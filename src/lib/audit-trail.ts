import { prisma } from './prisma';
import { AuditAction } from '@/types/entities';
import { DataAnonymizer } from './data-anonymization';

export interface AuditTrailOptions {
  entity: string;
  entityId: number;
  companyId: number;
  includeChanges?: boolean;
  sanitizeData?: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
  limit?: number;
}

export interface AuditTrailEntry {
  id: number;
  timestamp: Date;
  action: AuditAction;
  user?: {
    id: number;
    name: string;
    email: string;
  };
  client?: {
    id: number;
    name: string;
    email?: string;
  };
  changes?: any;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditTrailReport {
  entity: string;
  entityId: number;
  totalEntries: number;
  dateRange: {
    start: Date;
    end: Date;
  };
  entries: AuditTrailEntry[];
  summary: {
    actions: Record<AuditAction, number>;
    users: Array<{
      id: number;
      name: string;
      actionCount: number;
    }>;
    timeline: Array<{
      date: string;
      count: number;
    }>;
  };
}

export class AuditTrailGenerator {
  /**
   * Generate a comprehensive audit trail for an entity
   */
  static async generateAuditTrail(options: AuditTrailOptions): Promise<AuditTrailReport> {
    const {
      entity,
      entityId,
      companyId,
      includeChanges = true,
      sanitizeData = true,
      dateRange,
      limit = 1000
    } = options;

    // Get audit logs
    const logs = await prisma.auditLog.findMany({
      where: {
        company_id: companyId,
        entity,
        entity_id: entityId,
        ...(dateRange && {
          created_at: {
            gte: dateRange.start,
            lte: dateRange.end
          }
        })
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      },
      take: limit
    });

    // Calculate date range
    const actualDateRange = dateRange || {
      start: logs.length > 0 ? logs[logs.length - 1].created_at : new Date(),
      end: logs.length > 0 ? logs[0].created_at : new Date()
    };

    // Process entries
    const entries: AuditTrailEntry[] = logs.map((log: any) => ({
      id: log.id,
      timestamp: log.created_at,
      action: log.action,
      user: log.user ? {
        id: log.user.id,
        name: log.user.name,
        email: log.user.email
      } : undefined,
      client: log.client ? {
        id: log.client.id,
        name: log.client.name,
        email: log.client.email
      } : undefined,
      changes: includeChanges && log.changes ?
        (sanitizeData ? DataAnonymizer.sanitizeData(JSON.parse(log.changes)) : JSON.parse(log.changes)) :
        undefined,
      ipAddress: log.ip_address || undefined,
      userAgent: log.user_agent || undefined
    }));

    // Generate summary
    const summary = this.generateSummary(entries, actualDateRange);

    return {
      entity,
      entityId,
      totalEntries: logs.length,
      dateRange: actualDateRange,
      entries,
      summary
    };
  }

  /**
   * Generate audit trail summary
   */
  private static generateSummary(entries: AuditTrailEntry[], dateRange: { start: Date; end: Date }) {
    // Count actions
    const actions: Record<AuditAction, number> = {
      CREATE: 0,
      UPDATE: 0,
      DELETE: 0
    };

    // Count users
    const userCounts = new Map<number, { name: string; count: number }>();

    // Count timeline
    const timeline = new Map<string, number>();

    for (const entry of entries) {
      // Count actions
      actions[entry.action]++;

      // Count users
      if (entry.user) {
        const existing = userCounts.get(entry.user.id);
        if (existing) {
          existing.count++;
        } else {
          userCounts.set(entry.user.id, {
            name: entry.user.name,
            count: 1
          });
        }
      }

      // Count timeline (by day)
      const dateKey = entry.timestamp.toISOString().split('T')[0];
      timeline.set(dateKey, (timeline.get(dateKey) || 0) + 1);
    }

    return {
      actions,
      users: Array.from(userCounts.entries()).map(([id, data]) => ({
        id,
        name: data.name,
        actionCount: data.count
      })),
      timeline: Array.from(timeline.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count }))
    };
  }

  /**
   * Generate audit trail for multiple entities
   */
  static async generateBulkAuditTrail(
    companyId: number,
    entities: Array<{ entity: string; entityId: number }>,
    options: Omit<AuditTrailOptions, 'entity' | 'entityId' | 'companyId'> = {}
  ): Promise<AuditTrailReport[]> {
    const reports: AuditTrailReport[] = [];

    for (const { entity, entityId } of entities) {
      try {
        const report = await this.generateAuditTrail({
          ...options,
          entity,
          entityId,
          companyId
        });
        reports.push(report);
      } catch (error) {
        console.error(`Failed to generate audit trail for ${entity}:${entityId}:`, error);
      }
    }

    return reports;
  }

  /**
   * Export audit trail as CSV
   */
  static exportAsCSV(report: AuditTrailReport): string {
    const headers = [
      'Timestamp',
      'Action',
      'User',
      'Client',
      'IP Address',
      'Changes'
    ];

    const rows = report.entries.map(entry => [
      entry.timestamp.toISOString(),
      entry.action,
      entry.user ? `${entry.user.name} (${entry.user.email})` : '',
      entry.client ? `${entry.client.name}` : '',
      entry.ipAddress || '',
      entry.changes ? JSON.stringify(entry.changes) : ''
    ]);

    // Add summary rows
    rows.push([]);
    rows.push(['SUMMARY']);
    rows.push(['Total Entries', report.totalEntries.toString()]);
    rows.push(['Date Range', `${report.dateRange.start.toISOString()} to ${report.dateRange.end.toISOString()}`]);
    rows.push([]);
    rows.push(['Actions by Type']);
    Object.entries(report.summary.actions).forEach(([action, count]) => {
      rows.push([action, count.toString()]);
    });

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    return csvContent;
  }

  /**
   * Export audit trail as JSON
   */
  static exportAsJSON(report: AuditTrailReport): string {
    return JSON.stringify(report, null, 2);
  }

  /**
   * Generate compliance report for data access
   */
  static async generateDataAccessReport(
    companyId: number,
    dateRange: { start: Date; end: Date }
  ): Promise<{
    totalAccesses: number;
    accessesByEntity: Record<string, number>;
    accessesByUser: Array<{
      userId: number;
      userName: string;
      accessCount: number;
      entitiesAccessed: string[];
    }>;
    sensitiveDataAccess: Array<{
      timestamp: Date;
      user: string;
      entity: string;
      entityId: number;
      action: string;
    }>;
  }> {
    const logs = await prisma.auditLog.findMany({
      where: {
        company_id: companyId,
        created_at: {
          gte: dateRange.start,
          lte: dateRange.end
        }
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    const accessesByEntity: Record<string, number> = {};
    const accessesByUser = new Map<number, {
      userName: string;
      accessCount: number;
      entitiesAccessed: Set<string>;
    }>();

    const sensitiveDataAccess: Array<{
      timestamp: Date;
      user: string;
      entity: string;
      entityId: number;
      action: string;
    }> = [];

    // Define sensitive entities
    const sensitiveEntities = ['Client', 'User', 'InspectionPhoto'];

    for (const log of logs) {
      // Count by entity
      accessesByEntity[log.entity] = (accessesByEntity[log.entity] || 0) + 1;

      // Count by user
      if (log.user_id) {
        const existing = accessesByUser.get(log.user_id);
        if (existing) {
          existing.accessCount++;
          existing.entitiesAccessed.add(log.entity);
        } else {
          accessesByUser.set(log.user_id, {
            userName: log.user?.name || 'Unknown',
            accessCount: 1,
            entitiesAccessed: new Set([log.entity])
          });
        }
      }

      // Track sensitive data access
      if (sensitiveEntities.includes(log.entity)) {
        sensitiveDataAccess.push({
          timestamp: log.created_at,
          user: log.user?.name || 'Unknown',
          entity: log.entity,
          entityId: log.entity_id,
          action: log.action
        });
      }
    }

    return {
      totalAccesses: logs.length,
      accessesByEntity,
      accessesByUser: Array.from(accessesByUser.entries()).map(([userId, data]) => ({
        userId,
        userName: data.userName,
        accessCount: data.accessCount,
        entitiesAccessed: Array.from(data.entitiesAccessed)
      })),
      sensitiveDataAccess
    };
  }

  /**
   * Get audit trail statistics
   */
  static async getAuditStatistics(
    companyId: number,
    dateRange?: { start: Date; end: Date }
  ): Promise<{
    totalLogs: number;
    logsByAction: Record<AuditAction, number>;
    logsByEntity: Record<string, number>;
    activeUsers: number;
    averageLogsPerDay: number;
    mostActiveEntity: string;
    mostActiveUser: string;
  }> {
    const whereClause = {
      company_id: companyId,
      ...(dateRange && {
        created_at: {
          gte: dateRange.start,
          lte: dateRange.end
        }
      })
    };

    const [
      totalLogs,
      logsByAction,
      logsByEntity,
      activeUsers,
      dateRangeLogs
    ] = await Promise.all([
      prisma.auditLog.count({ where: whereClause }),
      prisma.auditLog.groupBy({
        by: ['action'],
        where: whereClause,
        _count: { id: true }
      }),
      prisma.auditLog.groupBy({
        by: ['entity'],
        where: whereClause,
        _count: { id: true }
      }),
      prisma.auditLog.findMany({
        where: whereClause,
        select: { user_id: true },
        distinct: ['user_id']
      }),
      dateRange ? prisma.auditLog.findMany({
        where: whereClause,
        select: { created_at: true }
      }) : Promise.resolve([])
    ]);

    // Calculate average logs per day
    let averageLogsPerDay = 0;
    if (dateRange && dateRangeLogs.length > 0) {
      const days = Math.max(1, Math.ceil((dateRange.end.getTime() - dateRange.start.getTime()) / (1000 * 60 * 60 * 24)));
      averageLogsPerDay = Math.round((dateRangeLogs.length / days) * 100) / 100;
    }

    // Find most active entity and user
    const entityCounts = logsByEntity.reduce((acc: Record<string, number>, item: any) => {
      acc[item.entity] = item._count.id;
      return acc;
    }, {} as Record<string, number>);

    const mostActiveEntity = Object.entries(entityCounts)
      .sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'None';

    // Get most active user
    const userLogs = await prisma.auditLog.groupBy({
      by: ['user_id'],
      where: whereClause,
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 1
    });

    let mostActiveUser = 'None';
    if (userLogs.length > 0 && userLogs[0].user_id) {
      const user = await prisma.user.findUnique({
        where: { id: userLogs[0].user_id },
        select: { name: true }
      });
      mostActiveUser = user?.name || 'Unknown';
    }

    return {
      totalLogs,
      logsByAction: logsByAction.reduce((acc: Record<AuditAction, number>, item: any) => {
        acc[item.action as AuditAction] = item._count.id;
        return acc;
      }, {} as Record<AuditAction, number>),
      logsByEntity: entityCounts,
      activeUsers: activeUsers.length,
      averageLogsPerDay,
      mostActiveEntity,
      mostActiveUser
    };
  }
}