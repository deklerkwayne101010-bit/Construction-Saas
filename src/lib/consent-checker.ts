import { prisma } from './prisma';
import { ConsentType } from '@/types/entities';

export interface ConsentCheckResult {
  hasConsent: boolean;
  consentRecord?: any;
  error?: string;
}

export class ConsentChecker {
  /**
   * Check if a client has given consent for a specific data processing activity
   */
  static async checkClientConsent(
    clientId: number,
    consentType: ConsentType,
    companyId: number
  ): Promise<ConsentCheckResult> {
    try {
      const consent = await prisma.consentRecord.findFirst({
        where: {
          company_id: companyId,
          client_id: clientId,
          consent_type: consentType,
          status: 'GRANTED',
          OR: [
            { expires_at: null },
            { expires_at: { gt: new Date() } }
          ]
        },
        orderBy: { created_at: 'desc' }
      });

      if (!consent) {
        return {
          hasConsent: false,
          error: `No active consent found for ${consentType}`
        };
      }

      return {
        hasConsent: true,
        consentRecord: consent
      };
    } catch (error) {
      return {
        hasConsent: false,
        error: `Error checking consent: ${error}`
      };
    }
  }

  /**
   * Check if user has given consent for data processing
   */
  static async checkUserConsent(
    userId: number,
    consentType: ConsentType,
    companyId: number
  ): Promise<ConsentCheckResult> {
    try {
      const consent = await prisma.consentRecord.findFirst({
        where: {
          company_id: companyId,
          user_id: userId,
          consent_type: consentType,
          status: 'GRANTED',
          OR: [
            { expires_at: null },
            { expires_at: { gt: new Date() } }
          ]
        },
        orderBy: { created_at: 'desc' }
      });

      if (!consent) {
        return {
          hasConsent: false,
          error: `No active consent found for ${consentType}`
        };
      }

      return {
        hasConsent: true,
        consentRecord: consent
      };
    } catch (error) {
      return {
        hasConsent: false,
        error: `Error checking consent: ${error}`
      };
    }
  }

  /**
   * Require consent for client data access
   * Throws an error if consent is not granted
   */
  static async requireClientConsent(
    clientId: number,
    consentType: ConsentType,
    companyId: number,
    operation: string = 'data access'
  ): Promise<void> {
    const result = await this.checkClientConsent(clientId, consentType, companyId);

    if (!result.hasConsent) {
      throw new Error(`Consent required for ${operation}: ${result.error}`);
    }
  }

  /**
   * Require consent for user data access
   * Throws an error if consent is not granted
   */
  static async requireUserConsent(
    userId: number,
    consentType: ConsentType,
    companyId: number,
    operation: string = 'data access'
  ): Promise<void> {
    const result = await this.checkUserConsent(userId, consentType, companyId);

    if (!result.hasConsent) {
      throw new Error(`Consent required for ${operation}: ${result.error}`);
    }
  }

  /**
   * Check if photo storage consent is granted for a client
   */
  static async canStoreClientPhotos(clientId: number, companyId: number): Promise<boolean> {
    const result = await this.checkClientConsent(clientId, 'PHOTO_STORAGE', companyId);
    return result.hasConsent;
  }

  /**
   * Check if data processing consent is granted for a client
   */
  static async canProcessClientData(clientId: number, companyId: number): Promise<boolean> {
    const result = await this.checkClientConsent(clientId, 'DATA_PROCESSING', companyId);
    return result.hasConsent;
  }

  /**
   * Check if marketing communications consent is granted
   */
  static async canSendMarketingCommunications(clientId: number, companyId: number): Promise<boolean> {
    const result = await this.checkClientConsent(clientId, 'MARKETING_COMMUNICATIONS', companyId);
    return result.hasConsent;
  }

  /**
   * Get all active consents for a client
   */
  static async getClientConsents(clientId: number, companyId: number): Promise<any[]> {
    try {
      return await prisma.consentRecord.findMany({
        where: {
          company_id: companyId,
          client_id: clientId,
          status: 'GRANTED',
          OR: [
            { expires_at: null },
            { expires_at: { gt: new Date() } }
          ]
        },
        orderBy: { created_at: 'desc' }
      });
    } catch (error) {
      console.error('Error fetching client consents:', error);
      return [];
    }
  }

  /**
   * Get consent summary for compliance reporting
   */
  static async getConsentSummary(companyId: number): Promise<{
    totalConsents: number;
    activeConsents: number;
    expiredConsents: number;
    revokedConsents: number;
    consentsByType: Record<string, number>;
  }> {
    try {
      const [
        totalConsents,
        activeConsents,
        expiredConsents,
        revokedConsents,
        consentsByType
      ] = await Promise.all([
        prisma.consentRecord.count({ where: { company_id: companyId } }),
        prisma.consentRecord.count({
          where: {
            company_id: companyId,
            status: 'GRANTED',
            OR: [
              { expires_at: null },
              { expires_at: { gt: new Date() } }
            ]
          }
        }),
        prisma.consentRecord.count({
          where: {
            company_id: companyId,
            status: 'EXPIRED'
          }
        }),
        prisma.consentRecord.count({
          where: {
            company_id: companyId,
            status: 'REVOKED'
          }
        }),
        prisma.consentRecord.groupBy({
          by: ['consent_type'],
          where: { company_id: companyId },
          _count: { id: true }
        })
      ]);

      const consentsByTypeMap: Record<string, number> = {};
      consentsByType.forEach((item: any) => {
        consentsByTypeMap[item.consent_type] = item._count.id;
      });

      return {
        totalConsents,
        activeConsents,
        expiredConsents,
        revokedConsents,
        consentsByType: consentsByTypeMap
      };
    } catch (error) {
      console.error('Error generating consent summary:', error);
      return {
        totalConsents: 0,
        activeConsents: 0,
        expiredConsents: 0,
        revokedConsents: 0,
        consentsByType: {}
      };
    }
  }

  /**
   * Middleware function to check consent before processing client data
   */
  static createConsentMiddleware(consentType: ConsentType, operation: string = 'data access') {
    return async (clientId: number, companyId: number): Promise<void> => {
      await this.requireClientConsent(clientId, consentType, companyId, operation);
    };
  }
}