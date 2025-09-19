import puppeteer, { Browser, Page } from 'puppeteer';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs/promises';

const prisma = new PrismaClient();

export interface PDFOptions {
  format?: 'A4' | 'A3' | 'Letter';
  orientation?: 'portrait' | 'landscape';
  margin?: {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };
  printBackground?: boolean;
  displayHeaderFooter?: boolean;
  headerTemplate?: string;
  footerTemplate?: string;
}

export interface TemplateData {
  [key: string]: any;
}

export interface BrandingConfig {
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  companyName?: string;
  companyReg?: string;
  companyVat?: string;
  footerText?: string;
}

export class PDFGenerator {
  private browser: Browser | null = null;

  async initialize(): Promise<void> {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu'
        ]
      });
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async generatePDF(
    html: string,
    options: PDFOptions = {},
    branding?: BrandingConfig
  ): Promise<Buffer> {
    await this.initialize();

    if (!this.browser) {
      throw new Error('Browser not initialized');
    }

    const page = await this.browser.newPage();

    try {
      // Set viewport for better rendering
      await page.setViewport({
        width: 1200,
        height: 1600,
        deviceScaleFactor: 1,
      });

      // Inject branding CSS if provided
      if (branding) {
        const brandingCSS = this.generateBrandingCSS(branding);
        html = html.replace('</head>', `<style>${brandingCSS}</style></head>`);
      }

      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: 30000
      });

      // Wait for any dynamic content to load
      await new Promise(resolve => setTimeout(resolve, 1000));

      const pdfBuffer = await page.pdf({
        format: options.format || 'A4',
        landscape: options.orientation === 'landscape',
        margin: options.margin || {
          top: '20mm',
          right: '15mm',
          bottom: '20mm',
          left: '15mm'
        },
        printBackground: options.printBackground !== false,
        displayHeaderFooter: options.displayHeaderFooter || false,
        headerTemplate: options.headerTemplate,
        footerTemplate: options.footerTemplate,
        preferCSSPageSize: true,
      });

      return Buffer.from(pdfBuffer);
    } finally {
      await page.close();
    }
  }

  async renderTemplate(
    templateContent: string,
    data: TemplateData,
    branding?: BrandingConfig
  ): Promise<string> {
    let html = templateContent;

    // Replace merge fields
    for (const [key, value] of Object.entries(data)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      html = html.replace(regex, this.formatValue(value));
    }

    // Add branding if provided
    if (branding) {
      html = this.injectBranding(html, branding);
    }

    return html;
  }

  private formatValue(value: any): string {
    if (value === null || value === undefined) return '';

    if (typeof value === 'number') {
      // Format currency values
      if (typeof value === 'number' && value % 1 !== 0) {
        return new Intl.NumberFormat('en-ZA', {
          style: 'currency',
          currency: 'ZAR'
        }).format(value);
      }
      return value.toString();
    }

    if (value instanceof Date) {
      return value.toLocaleDateString('en-ZA');
    }

    if (Array.isArray(value)) {
      return value.join(', ');
    }

    return String(value);
  }

  private generateBrandingCSS(branding: BrandingConfig): string {
    return `
      :root {
        --primary-color: ${branding.primaryColor || '#2563eb'};
        --secondary-color: ${branding.secondaryColor || '#64748b'};
      }

      .company-logo {
        max-width: 200px;
        max-height: 80px;
      }

      .company-header {
        color: var(--primary-color);
        font-weight: bold;
      }

      .footer-text {
        font-size: 10px;
        color: var(--secondary-color);
        text-align: center;
      }

      .brand-accent {
        color: var(--primary-color);
      }

      @media print {
        .no-print {
          display: none !important;
        }
      }
    `;
  }

  private injectBranding(html: string, branding: BrandingConfig): string {
    // Inject company info into header if placeholders exist
    if (branding.companyName) {
      html = html.replace(/{{company_name}}/g, branding.companyName);
    }
    if (branding.companyReg) {
      html = html.replace(/{{company_reg}}/g, branding.companyReg);
    }
    if (branding.companyVat) {
      html = html.replace(/{{company_vat}}/g, branding.companyVat);
    }
    if (branding.footerText) {
      html = html.replace(/{{footer_text}}/g, branding.footerText);
    }

    return html;
  }

  // Utility method to generate numbered documents
  async generateDocumentNumber(
    companyId: number,
    type: string,
    prefix: string
  ): Promise<string> {
    const currentYear = new Date().getFullYear();

    // Get the last number for this type and year
    const lastDoc = await prisma.documentSequence.findFirst({
      where: {
        company_id: companyId,
        type,
        year: currentYear
      },
      orderBy: {
        sequence_number: 'desc'
      }
    });

    const nextNumber = (lastDoc?.sequence_number || 0) + 1;

    // Create new sequence record
    await prisma.documentSequence.create({
      data: {
        company_id: companyId,
        type,
        year: currentYear,
        sequence_number: nextNumber,
        prefix
      }
    });

    // Format: PREFIX-YYYY-XXXX
    return `${prefix}-${currentYear}-${nextNumber.toString().padStart(4, '0')}`;
  }
}

// Singleton instance
export const pdfGenerator = new PDFGenerator();

// Cleanup on process exit
process.on('exit', () => {
  pdfGenerator.close();
});

process.on('SIGINT', () => {
  pdfGenerator.close().finally(() => process.exit());
});

process.on('SIGTERM', () => {
  pdfGenerator.close().finally(() => process.exit());
});