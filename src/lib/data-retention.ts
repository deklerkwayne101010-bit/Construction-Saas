import { prisma } from './prisma';
import { DataRetentionType } from '@/types/entities';

export interface CleanupResult {
  recordsDeleted: number;
  errors: string[];
}

export class DataRetentionManager {
  /**
   * Run cleanup for all active data retention policies for a company
   */
  static async runCleanupForCompany(companyId: number): Promise<CleanupResult> {
    const result: CleanupResult = {
      recordsDeleted: 0,
      errors: []
    };

    try {
      // Get all active retention policies for the company
      const policies = await prisma.dataRetentionPolicy.findMany({
        where: {
          company_id: companyId,
          is_active: true,
          auto_delete: true
        }
      });

      for (const policy of policies) {
        try {
          const policyResult = await this.cleanupDataType(companyId, policy);
          result.recordsDeleted += policyResult.recordsDeleted;

          // Update last cleanup timestamp
          await prisma.dataRetentionPolicy.update({
            where: { id: policy.id },
            data: { last_cleanup_at: new Date() }
          });
        } catch (error) {
          result.errors.push(`Failed to cleanup ${policy.data_type}: ${error}`);
        }
      }
    } catch (error) {
      result.errors.push(`Failed to run cleanup for company ${companyId}: ${error}`);
    }

    return result;
  }

  /**
   * Cleanup data for a specific retention policy
   */
  static async cleanupDataType(companyId: number, policy: any): Promise<CleanupResult> {
    const result: CleanupResult = {
      recordsDeleted: 0,
      errors: []
    };

    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - policy.retention_period_months);

    try {
      switch (policy.data_type) {
        case 'CLIENT_DATA':
          result.recordsDeleted += await this.cleanupClientData(companyId, cutoffDate);
          break;
        case 'INSPECTION_PHOTOS':
          result.recordsDeleted += await this.cleanupInspectionPhotos(companyId, cutoffDate);
          break;
        case 'FINANCIAL_RECORDS':
          result.recordsDeleted += await this.cleanupFinancialRecords(companyId, cutoffDate);
          break;
        case 'AUDIT_LOGS':
          result.recordsDeleted += await this.cleanupAuditLogs(companyId, cutoffDate);
          break;
        case 'USER_ACTIVITY':
          result.recordsDeleted += await this.cleanupUserActivity(companyId, cutoffDate);
          break;
        default:
          result.errors.push(`Unknown data type: ${policy.data_type}`);
      }
    } catch (error) {
      result.errors.push(`Error cleaning up ${policy.data_type}: ${error}`);
    }

    return result;
  }

  /**
   * Cleanup old client data (clients not accessed recently)
   */
  private static async cleanupClientData(companyId: number, cutoffDate: Date): Promise<number> {
    // Find clients that haven't been accessed since cutoff date
    const oldClients = await prisma.client.findMany({
      where: {
        company_id: companyId,
        updated_at: {
          lt: cutoffDate
        },
        last_login_at: {
          lt: cutoffDate
        }
      },
      select: { id: true }
    });

    if (oldClients.length === 0) return 0;

    // Anonymize client data instead of deleting (POPIA compliance)
    const clientIds = oldClients.map((c: { id: number }) => c.id);

    await prisma.client.updateMany({
      where: {
        id: { in: clientIds },
        company_id: companyId
      },
      data: {
        name: '[REDACTED]',
        contact_person: null,
        email: null,
        phone: null,
        address: null,
      }
    });

    return oldClients.length;
  }

  /**
   * Cleanup old inspection photos
   */
  private static async cleanupInspectionPhotos(companyId: number, cutoffDate: Date): Promise<number> {
    const oldPhotos = await prisma.inspectionPhoto.findMany({
      where: {
        company_id: companyId,
        created_at: {
          lt: cutoffDate
        }
      },
      select: { id: true, url: true }
    });

    if (oldPhotos.length === 0) return 0;

    // Delete from database (files should be cleaned up separately)
    await prisma.inspectionPhoto.deleteMany({
      where: {
        id: { in: oldPhotos.map((p: { id: number; url: string }) => p.id) },
        company_id: companyId
      }
    });

    return oldPhotos.length;
  }

  /**
   * Cleanup old financial records
   */
  private static async cleanupFinancialRecords(companyId: number, cutoffDate: Date): Promise<number> {
    let deletedCount = 0;

    // Delete old expenses
    const deletedExpenses = await prisma.expense.deleteMany({
      where: {
        company_id: companyId,
        date: {
          lt: cutoffDate
        }
      }
    });
    deletedCount += deletedExpenses.count;

    // Delete old timesheets
    const deletedTimesheets = await prisma.timesheet.deleteMany({
      where: {
        company_id: companyId,
        date: {
          lt: cutoffDate
        }
      }
    });
    deletedCount += deletedTimesheets.count;

    return deletedCount;
  }

  /**
   * Cleanup old audit logs
   */
  private static async cleanupAuditLogs(companyId: number, cutoffDate: Date): Promise<number> {
    const deletedLogs = await prisma.auditLog.deleteMany({
      where: {
        company_id: companyId,
        created_at: {
          lt: cutoffDate
        }
      }
    });

    return deletedLogs.count;
  }

  /**
   * Cleanup old user activity data
   */
  private static async cleanupUserActivity(companyId: number, cutoffDate: Date): Promise<number> {
    let deletedCount = 0;

    // Delete old notifications
    const deletedNotifications = await prisma.notification.deleteMany({
      where: {
        company_id: companyId,
        created_at: {
          lt: cutoffDate
        }
      }
    });
    deletedCount += deletedNotifications.count;

    // Delete old notification analytics
    const deletedAnalytics = await prisma.notificationAnalytics.deleteMany({
      where: {
        company_id: companyId,
        date: {
          lt: cutoffDate
        }
      }
    });
    deletedCount += deletedAnalytics.count;

    return deletedCount;
  }

  /**
   * Get data retention summary for a company
   */
  static async getRetentionSummary(companyId: number) {
    const policies = await prisma.dataRetentionPolicy.findMany({
      where: {
        company_id: companyId,
        is_active: true
      },
      orderBy: { data_type: 'asc' }
    });

    const summary = await Promise.all(
      policies.map(async (policy: any) => {
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - policy.retention_period_months);

        let recordCount = 0;

        switch (policy.data_type) {
          case 'CLIENT_DATA':
            recordCount = await prisma.client.count({
              where: {
                company_id: companyId,
                updated_at: { lt: cutoffDate }
              }
            });
            break;
          case 'INSPECTION_PHOTOS':
            recordCount = await prisma.inspectionPhoto.count({
              where: {
                company_id: companyId,
                created_at: { lt: cutoffDate }
              }
            });
            break;
          case 'FINANCIAL_RECORDS':
            const expenseCount = await prisma.expense.count({
              where: {
                company_id: companyId,
                date: { lt: cutoffDate }
              }
            });
            const timesheetCount = await prisma.timesheet.count({
              where: {
                company_id: companyId,
                date: { lt: cutoffDate }
              }
            });
            recordCount = expenseCount + timesheetCount;
            break;
          case 'AUDIT_LOGS':
            recordCount = await prisma.auditLog.count({
              where: {
                company_id: companyId,
                created_at: { lt: cutoffDate }
              }
            });
            break;
          case 'USER_ACTIVITY':
            const notificationCount = await prisma.notification.count({
              where: {
                company_id: companyId,
                created_at: { lt: cutoffDate }
              }
            });
            const analyticsCount = await prisma.notificationAnalytics.count({
              where: {
                company_id: companyId,
                date: { lt: cutoffDate }
              }
            });
            recordCount = notificationCount + analyticsCount;
            break;
        }

        return {
          ...policy,
          recordsEligibleForDeletion: recordCount,
          cutoffDate
        };
      })
    );

    return summary;
  }

  /**
   * Validate retention period meets minimum legal requirements
   */
  static validateRetentionPeriod(dataType: DataRetentionType, months: number): boolean {
    const minimumPeriods: Record<DataRetentionType, number> = {
      'CLIENT_DATA': 84, // 7 years (POPIA)
      'INSPECTION_PHOTOS': 120, // 10 years (construction standards)
      'FINANCIAL_RECORDS': 60, // 5 years (tax requirements)
      'AUDIT_LOGS': 84, // 7 years (compliance)
      'USER_ACTIVITY': 36 // 3 years (general data protection)
    };

    return months >= minimumPeriods[dataType];
  }
}