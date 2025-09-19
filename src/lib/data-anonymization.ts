import { prisma } from './prisma';

export interface AnonymizationResult {
  recordsAnonymized: number;
  errors: string[];
}

export class DataAnonymizer {
  /**
   * Anonymize client data for POPIA compliance
   */
  static async anonymizeClientData(clientId: number, companyId: number): Promise<AnonymizationResult> {
    const result: AnonymizationResult = {
      recordsAnonymized: 0,
      errors: []
    };

    try {
      // Anonymize client personal information
      await prisma.client.update({
        where: {
          id: clientId,
          company_id: companyId
        },
        data: {
          name: this.generateAnonymizedName(),
          contact_person: null,
          email: this.generateAnonymizedEmail(),
          phone: null,
          address: null,
        }
      });

      result.recordsAnonymized++;

      // Anonymize related inspection data if needed
      await this.anonymizeClientInspections(clientId, companyId, result);

    } catch (error) {
      result.errors.push(`Failed to anonymize client ${clientId}: ${error}`);
    }

    return result;
  }

  /**
   * Anonymize user data (for testing or compliance)
   */
  static async anonymizeUserData(userId: number, companyId: number): Promise<AnonymizationResult> {
    const result: AnonymizationResult = {
      recordsAnonymized: 0,
      errors: []
    };

    try {
      await prisma.user.update({
        where: {
          id: userId,
          company_id: companyId
        },
        data: {
          name: this.generateAnonymizedName(),
          email: this.generateAnonymizedEmail(),
        }
      });

      result.recordsAnonymized++;
    } catch (error) {
      result.errors.push(`Failed to anonymize user ${userId}: ${error}`);
    }

    return result;
  }

  /**
   * Anonymize inspection photos metadata
   */
  static async anonymizeInspectionPhotos(inspectionId: number, companyId: number): Promise<AnonymizationResult> {
    const result: AnonymizationResult = {
      recordsAnonymized: 0,
      errors: []
    };

    try {
      const photos = await prisma.inspectionPhoto.findMany({
        where: {
          inspection_id: inspectionId,
          company_id: companyId
        }
      });

      for (const photo of photos) {
        await prisma.inspectionPhoto.update({
          where: { id: photo.id },
          data: {
            latitude: null,
            longitude: null,
            accuracy: null,
            exif_data: null,
          }
        });
        result.recordsAnonymized++;
      }
    } catch (error) {
      result.errors.push(`Failed to anonymize inspection photos for inspection ${inspectionId}: ${error}`);
    }

    return result;
  }

  /**
   * Generate anonymized name
   */
  private static generateAnonymizedName(): string {
    const adjectives = ['Anonymous', 'Private', 'Protected', 'Secure', 'Hidden'];
    const nouns = ['User', 'Client', 'Person', 'Individual', 'Entity'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const number = Math.floor(Math.random() * 10000);
    return `${adj} ${noun} ${number}`;
  }

  /**
   * Generate anonymized email
   */
  private static generateAnonymizedEmail(): string {
    const domains = ['anonymous.local', 'private.local', 'redacted.local'];
    const domain = domains[Math.floor(Math.random() * domains.length)];
    const random = Math.random().toString(36).substring(2, 8);
    return `user.${random}@${domain}`;
  }

  /**
   * Anonymize client-related inspection data
   */
  private static async anonymizeClientInspections(
    clientId: number,
    companyId: number,
    result: AnonymizationResult
  ): Promise<void> {
    try {
      // Find all inspections for this client
      const inspections = await prisma.inspection.findMany({
        where: {
          project: {
            client_id: clientId,
            company_id: companyId
          }
        },
        select: { id: true }
      });

      for (const inspection of inspections) {
        // Anonymize GPS data in inspections
        await prisma.inspection.update({
          where: { id: inspection.id },
          data: {
            latitude: null,
            longitude: null,
            accuracy: null,
          }
        });

        // Anonymize photo metadata
        const photoResult = await this.anonymizeInspectionPhotos(inspection.id, companyId);
        result.recordsAnonymized += photoResult.recordsAnonymized;
        result.errors.push(...photoResult.errors);
      }
    } catch (error) {
      result.errors.push(`Failed to anonymize client inspections: ${error}`);
    }
  }

  /**
   * Create a masked version of sensitive data for display
   */
  static maskSensitiveData(data: string, visibleChars: number = 4): string {
    if (!data || data.length <= visibleChars) {
      return '*'.repeat(data?.length || 4);
    }

    const visible = data.substring(0, visibleChars);
    const masked = '*'.repeat(data.length - visibleChars);
    return visible + masked;
  }

  /**
   * Mask email address
   */
  static maskEmail(email: string): string {
    if (!email || !email.includes('@')) {
      return this.maskSensitiveData(email);
    }

    const [local, domain] = email.split('@');
    const maskedLocal = local.length > 2
      ? local.substring(0, 2) + '*'.repeat(local.length - 2)
      : local + '*';

    return `${maskedLocal}@${domain}`;
  }

  /**
   * Mask phone number
   */
  static maskPhone(phone: string): string {
    if (!phone || phone.length < 4) {
      return this.maskSensitiveData(phone);
    }

    // Keep last 4 digits visible for South African numbers
    const visible = phone.substring(phone.length - 4);
    const masked = '*'.repeat(phone.length - 4);
    return masked + visible;
  }

  /**
   * Check if data contains personal information
   */
  static containsPersonalInfo(data: any): boolean {
    if (typeof data !== 'string') return false;

    // Check for email patterns
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
    if (emailRegex.test(data)) return true;

    // Check for South African phone numbers
    const phoneRegex = /(\+27|27|0)[6-8][0-9]{8}/;
    if (phoneRegex.test(data.replace(/\s+/g, ''))) return true;

    // Check for ID numbers (13 digits)
    const idRegex = /\b\d{13}\b/;
    if (idRegex.test(data)) return true;

    return false;
  }

  /**
   * Sanitize data by removing or masking personal information
   */
  static sanitizeData(data: any): any {
    if (typeof data === 'string') {
      if (this.containsPersonalInfo(data)) {
        return '[REDACTED - CONTAINS PERSONAL INFORMATION]';
      }
    } else if (Array.isArray(data)) {
      return data.map(item => this.sanitizeData(item));
    } else if (data && typeof data === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(data)) {
        // Skip sensitive fields
        if (['email', 'phone', 'address', 'id_number', 'social_security'].includes(key.toLowerCase())) {
          sanitized[key] = '[REDACTED]';
        } else {
          sanitized[key] = this.sanitizeData(value);
        }
      }
      return sanitized;
    }

    return data;
  }

  /**
   * Generate compliance-safe export of client data
   */
  static async generateComplianceExport(clientId: number, companyId: number): Promise<any> {
    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        company_id: companyId
      },
      include: {
        projects: {
          include: {
            inspections: {
              include: {
                findings: true,
                photos: {
                  select: {
                    id: true,
                    filename: true,
                    created_at: true,
                    // Exclude GPS and EXIF data
                  }
                }
              }
            },
            estimates: {
              select: {
                id: true,
                name: true,
                total_amount: true,
                status: true,
                created_at: true
              }
            },
            invoices: {
              select: {
                id: true,
                invoice_number: true,
                total_amount: true,
                status: true,
                issue_date: true
              }
            }
          }
        }
      }
    });

    if (!client) {
      throw new Error('Client not found');
    }

    // Sanitize the data
    return {
      export_date: new Date().toISOString(),
      compliance_note: 'This export has been sanitized to comply with POPIA regulations',
      client: {
        id: client.id,
        name: this.maskSensitiveData(client.name),
        contact_person: client.contact_person ? this.maskSensitiveData(client.contact_person) : null,
        email: client.email ? this.maskEmail(client.email) : null,
        phone: client.phone ? this.maskPhone(client.phone) : null,
        address: client.address ? '[REDACTED]' : null,
        created_at: client.created_at,
        projects_count: client.projects.length,
        inspections_count: client.projects.reduce((sum: number, p: any) => sum + p.inspections.length, 0),
        estimates_count: client.projects.reduce((sum: number, p: any) => sum + p.estimates.length, 0),
        invoices_count: client.projects.reduce((sum: number, p: any) => sum + p.invoices.length, 0),
      },
      summary: {
        total_projects: client.projects.length,
        total_inspections: client.projects.reduce((sum: number, p: any) => sum + p.inspections.length, 0),
        total_findings: client.projects.reduce((sum: number, p: any) => sum + p.inspections.reduce((sum2: number, i: any) => sum2 + i.findings.length, 0), 0),
        total_photos: client.projects.reduce((sum: number, p: any) => sum + p.inspections.reduce((sum2: number, i: any) => sum2 + i.photos.length, 0), 0),
      }
    };
  }
}