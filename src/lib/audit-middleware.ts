import { AuditLogger } from './audit-logger';
import { prisma } from './prisma';
import { AuditAction } from '@/types/entities';

export interface AuditContext {
  companyId: number;
  userId?: number;
  clientId?: number;
}

/**
 * Higher-order function that wraps Prisma operations with audit logging
 */
export function withAudit<T extends any[], R>(
  operation: (...args: T) => Promise<R>,
  context: AuditContext,
  auditConfig: {
    entity: string;
    action: AuditAction;
    getEntityId?: (result: R, ...args: T) => number;
    getChanges?: (result: R, ...args: T) => Record<string, any>;
  }
) {
  return async (...args: T): Promise<R> => {
    // For updates and deletes, get the old data first
    let oldData: Record<string, any> | undefined;

    if (auditConfig.action === 'UPDATE' || auditConfig.action === 'DELETE') {
      // Try to get existing data if we have an entity ID
      const entityId = auditConfig.getEntityId ?
        auditConfig.getEntityId(null as any, ...args) :
        (args[0] as any)?.where?.id || (args[0] as any)?.id;

      if (entityId && auditConfig.entity) {
        try {
          const modelName = auditConfig.entity.toLowerCase();
          if (prisma[modelName as keyof typeof prisma]) {
            const model = prisma[modelName as keyof typeof prisma] as any;
            oldData = await model.findUnique({
              where: { id: entityId }
            });
          }
        } catch (error) {
          // Silently fail if we can't get old data
          console.warn('Could not retrieve old data for audit logging:', error);
        }
      }
    }

    // Execute the operation
    const result = await operation(...args);

    // Log the audit event
    try {
      const entityId = auditConfig.getEntityId ?
        auditConfig.getEntityId(result, ...args) :
        (result as any)?.id;

      if (entityId) {
        let changes: Record<string, any> | undefined;

        if (auditConfig.getChanges) {
          changes = auditConfig.getChanges(result, ...args);
        } else {
          // Default change calculation
          if (auditConfig.action === 'CREATE') {
            changes = { new: result };
          } else if (auditConfig.action === 'UPDATE') {
            changes = {
              old: oldData,
              new: result,
              diff: AuditLogger.calculateDiff(oldData || {}, result as Record<string, any>)
            };
          } else if (auditConfig.action === 'DELETE') {
            changes = { deleted: oldData };
          }
        }

        await AuditLogger.log({
          companyId: context.companyId,
          userId: context.userId,
          clientId: context.clientId,
          action: auditConfig.action,
          entity: auditConfig.entity,
          entityId,
          changes,
        });
      }
    } catch (error) {
      // Log audit errors but don't fail the operation
      console.error('Audit logging failed:', error);
    }

    return result;
  };
}

/**
 * Helper function to create audit-enabled Prisma operations
 */
export function createAuditedOperation(
  model: keyof typeof prisma,
  operation: string,
  context: AuditContext
) {
  const prismaModel = prisma[model] as any;
  const prismaOperation = prismaModel[operation];

  return withAudit(
    async (...args: any[]) => {
      return await prismaOperation(...args);
    },
    context,
    {
      entity: model as string,
      action: operation.toUpperCase() as AuditAction,
      getEntityId: (result: any, ...args: any[]) => {
        return result?.id || args[0]?.where?.id || args[0]?.id;
      },
    }
  );
}

/**
 * Utility to get audit context from request
 */
export async function getAuditContext(request: Request): Promise<AuditContext | null> {
  try {
    // This would typically come from session/auth context
    // For now, return null - implement based on your auth system
    return null;
  } catch (error) {
    console.error('Failed to get audit context:', error);
    return null;
  }
}

/**
 * Decorator for API route handlers to enable audit logging
 */
export function withAuditLogging(
  entity: string,
  action: AuditAction,
  getEntityId?: (result: any, request: Request) => number,
  getChanges?: (result: any, request: Request) => Record<string, any>
) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const request = args[0] as Request;
      const context = await getAuditContext(request);

      if (!context) {
        // No audit context available, just execute normally
        return await originalMethod.apply(this, args);
      }

      // Wrap the operation with audit logging
      const auditedOperation = withAudit(
        async () => await originalMethod.apply(this, args),
        context,
        {
          entity,
          action,
          getEntityId: getEntityId ? (result) => getEntityId(result, request) : undefined,
          getChanges: getChanges ? (result) => getChanges(result, request) : undefined,
        }
      );

      return await auditedOperation();
    };

    return descriptor;
  };
}