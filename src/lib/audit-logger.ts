import { AuditAction } from '@/types/entities';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';

export interface AuditLogData {
  companyId: number;
  userId?: number;
  clientId?: number;
  action: AuditAction;
  entity: string;
  entityId: number;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export class AuditLogger {
  /**
   * Log an audit event
   */
  static async log(data: AuditLogData): Promise<void> {
    try {
      // Get IP address and user agent from headers if not provided
      const headersList = await headers();
      const ipAddress = data.ipAddress || this.getClientIP(headersList);
      const userAgent = data.userAgent || headersList.get('user-agent') || undefined;

      await prisma.auditLog.create({
        data: {
          company_id: data.companyId,
          user_id: data.userId,
          client_id: data.clientId,
          action: data.action,
          entity: data.entity,
          entity_id: data.entityId,
          changes: data.changes ? JSON.stringify(data.changes) : null,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
      });
    } catch (error) {
      // Log audit logging errors to console but don't throw
      // This prevents audit logging failures from breaking business logic
      console.error('Failed to create audit log:', error);
    }
  }

  /**
   * Log entity creation
   */
  static async logCreate(
    companyId: number,
    userId: number | undefined,
    entity: string,
    entityId: number,
    newData?: Record<string, any>
  ): Promise<void> {
    await this.log({
      companyId,
      userId,
      action: 'CREATE',
      entity,
      entityId,
      changes: newData ? { new: newData } : undefined,
    });
  }

  /**
   * Log entity update with diff
   */
  static async logUpdate(
    companyId: number,
    userId: number | undefined,
    entity: string,
    entityId: number,
    oldData?: Record<string, any>,
    newData?: Record<string, any>
  ): Promise<void> {
    const changes: Record<string, any> = {};

    if (oldData) changes.old = oldData;
    if (newData) changes.new = newData;

    await this.log({
      companyId,
      userId,
      action: 'UPDATE',
      entity,
      entityId,
      changes: Object.keys(changes).length > 0 ? changes : undefined,
    });
  }

  /**
   * Log entity deletion
   */
  static async logDelete(
    companyId: number,
    userId: number | undefined,
    entity: string,
    entityId: number,
    deletedData?: Record<string, any>
  ): Promise<void> {
    await this.log({
      companyId,
      userId,
      action: 'DELETE',
      entity,
      entityId,
      changes: deletedData ? { deleted: deletedData } : undefined,
    });
  }

  /**
   * Get audit trail for an entity
   */
  static async getAuditTrail(
    companyId: number,
    entity: string,
    entityId: number,
    limit: number = 50
  ) {
    return await prisma.auditLog.findMany({
      where: {
        company_id: companyId,
        entity,
        entity_id: entityId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: limit,
    });
  }

  /**
   * Get audit logs for a company with filtering
   */
  static async getCompanyAuditLogs(
    companyId: number,
    filters: {
      userId?: number;
      clientId?: number;
      entity?: string;
      action?: AuditAction;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    } = {}
  ) {
    const {
      userId,
      clientId,
      entity,
      action,
      startDate,
      endDate,
      limit = 50,
      offset = 0,
    } = filters;

    return await prisma.auditLog.findMany({
      where: {
        company_id: companyId,
        ...(userId && { user_id: userId }),
        ...(clientId && { client_id: clientId }),
        ...(entity && { entity }),
        ...(action && { action }),
        ...(startDate || endDate ? {
          created_at: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        } : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Extract client IP address from headers
   */
  private static getClientIP(headers: Headers): string | undefined {
    // Check common headers for IP address
    const ipHeaders = [
      'x-forwarded-for',
      'x-real-ip',
      'x-client-ip',
      'cf-connecting-ip',
      'fastly-client-ip',
      'true-client-ip',
      'x-cluster-client-ip',
      'x-forwarded',
      'forwarded-for',
      'forwarded',
    ];

    for (const header of ipHeaders) {
      const value = headers.get(header);
      if (value) {
        // Take the first IP if there are multiple (comma-separated)
        const ip = value.split(',')[0].trim();
        if (ip && this.isValidIP(ip)) {
          return ip;
        }
      }
    }

    return undefined;
  }

  /**
   * Validate IP address format
   */
  private static isValidIP(ip: string): boolean {
    // Basic IPv4 and IPv6 validation
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;

    if (ipv4Regex.test(ip)) {
      // Validate IPv4 ranges
      const parts = ip.split('.');
      return parts.every(part => {
        const num = parseInt(part, 10);
        return num >= 0 && num <= 255;
      });
    }

    return ipv6Regex.test(ip);
  }

  /**
   * Calculate diff between two objects
   */
  static calculateDiff(oldObj: Record<string, any>, newObj: Record<string, any>): Record<string, any> {
    const diff: Record<string, any> = {};

    // Get all keys from both objects
    const allKeys = new Set([...Object.keys(oldObj || {}), ...Object.keys(newObj || {})]);

    for (const key of allKeys) {
      const oldValue = oldObj?.[key];
      const newValue = newObj?.[key];

      // Deep comparison for objects/arrays
      if (this.isObject(oldValue) && this.isObject(newValue)) {
        const nestedDiff = this.calculateDiff(oldValue, newValue);
        if (Object.keys(nestedDiff).length > 0) {
          diff[key] = nestedDiff;
        }
      } else if (oldValue !== newValue) {
        diff[key] = {
          from: oldValue,
          to: newValue,
        };
      }
    }

    return diff;
  }

  private static isObject(value: any): boolean {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
}