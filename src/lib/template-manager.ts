import { PrismaClient } from '@prisma/client';
import { PDFGenerator, TemplateData, BrandingConfig } from './pdf-generator';

const prisma = new PrismaClient();

export interface TemplateConfig {
  id?: number;
  companyId: number;
  name: string;
  type: string;
  content: string;
  variables?: string[];
  isDefault?: boolean;
  createdBy: number;
}

export interface DocumentGenerationOptions {
  templateId?: number;
  templateType: string;
  data: TemplateData;
  branding?: BrandingConfig;
  pdfOptions?: any;
}

export class TemplateManager {
  private pdfGenerator: PDFGenerator;

  constructor() {
    this.pdfGenerator = new PDFGenerator();
  }

  // Template CRUD operations
  async createTemplate(config: TemplateConfig): Promise<any> {
    return await prisma.documentTemplate.create({
      data: {
        company_id: config.companyId,
        name: config.name,
        type: config.type,
        content: config.content,
        variables: config.variables || [],
        is_default: config.isDefault || false,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async getTemplate(templateId: number): Promise<any> {
    return await prisma.documentTemplate.findUnique({
      where: { id: templateId },
    });
  }

  async getTemplatesByType(companyId: number, type: string): Promise<any[]> {
    return await prisma.documentTemplate.findMany({
      where: {
        company_id: companyId,
        type,
      },
      orderBy: {
        is_default: 'desc',
        created_at: 'desc',
      },
    });
  }

  async updateTemplate(templateId: number, updates: Partial<TemplateConfig>): Promise<any> {
    return await prisma.documentTemplate.update({
      where: { id: templateId },
      data: {
        ...(updates.name && { name: updates.name }),
        ...(updates.content && { content: updates.content }),
        ...(updates.variables && { variables: updates.variables }),
        ...(updates.isDefault !== undefined && { is_default: updates.isDefault }),
        updated_at: new Date(),
      },
    });
  }

  async deleteTemplate(templateId: number): Promise<void> {
    await prisma.documentTemplate.delete({
      where: { id: templateId },
    });
  }

  async setDefaultTemplate(companyId: number, type: string, templateId: number): Promise<void> {
    // First, unset all default templates for this type
    await prisma.documentTemplate.updateMany({
      where: {
        company_id: companyId,
        type,
      },
      data: {
        is_default: false,
      },
    });

    // Then set the new default
    await prisma.documentTemplate.update({
      where: { id: templateId },
      data: {
        is_default: true,
      },
    });
  }

  // Document generation
  async generateDocument(options: DocumentGenerationOptions): Promise<Buffer> {
    let template;

    if (options.templateId) {
      template = await this.getTemplate(options.templateId);
    } else {
      // Get default template for the type
      const templates = await this.getTemplatesByType(options.data.companyId as number, options.templateType);
      template = templates.find(t => t.is_default) || templates[0];
    }

    if (!template) {
      throw new Error(`No template found for type: ${options.templateType}`);
    }

    // Render template with data
    const html = await this.pdfGenerator.renderTemplate(
      template.content,
      options.data,
      options.branding
    );

    // Generate PDF
    return await this.pdfGenerator.generatePDF(html, options.pdfOptions, options.branding);
  }

  // Template validation and utilities
  extractVariables(templateContent: string): string[] {
    const variableRegex = /\{\{(\w+)\}\}/g;
    const variables = new Set<string>();
    let match;

    while ((match = variableRegex.exec(templateContent)) !== null) {
      variables.add(match[1]);
    }

    return Array.from(variables);
  }

  validateTemplateData(templateContent: string, data: TemplateData): { valid: boolean; missing: string[] } {
    const requiredVars = this.extractVariables(templateContent);
    const providedVars = Object.keys(data);
    const missing = requiredVars.filter(v => !providedVars.includes(v));

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  // Predefined template generators
  async createDefaultTemplates(companyId: number, createdBy: number): Promise<void> {
    const defaultTemplates = [
      this.createInspectionReportTemplate(),
      this.createQuoteTemplate(),
      this.createJobCardTemplate(),
      this.createVariationOrderTemplate(),
      this.createPurchaseOrderTemplate(),
      this.createDeliveryNoteTemplate(),
      this.createCompletionCertificateTemplate(),
      this.createInvoiceTemplate(),
      this.createCreditNoteTemplate(),
    ];

    for (const template of defaultTemplates) {
      await this.createTemplate({
        companyId,
        name: template.name,
        type: template.type,
        content: template.content,
        variables: template.variables,
        isDefault: true,
        createdBy,
      });
    }
  }

  private createInspectionReportTemplate() {
    return {
      name: 'Default Inspection Report',
      type: 'inspection_report',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'project_name', 'site_address', 'client_name', 'inspector_name', 'inspection_date', 'findings', 'photos'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Inspection Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .section { margin-bottom: 30px; }
        .section h2 { color: #333; border-bottom: 1px solid #ddd; padding-bottom: 5px; }
        .finding { margin-bottom: 15px; padding: 10px; border: 1px solid #ddd; }
        .photo-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
        .photo { max-width: 100%; height: auto; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>INSPECTION REPORT</h1>
        <p><strong>Project:</strong> {{project_name}}</p>
        <p><strong>Site:</strong> {{site_address}}</p>
        <p><strong>Client:</strong> {{client_name}}</p>
        <p><strong>Inspector:</strong> {{inspector_name}}</p>
        <p><strong>Date:</strong> {{inspection_date}}</p>
    </div>

    <div class="section">
        <h2>Findings</h2>
        {{findings}}
    </div>

    <div class="section">
        <h2>Photos</h2>
        <div class="photo-grid">
            {{photos}}
        </div>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createQuoteTemplate() {
    return {
      name: 'Default Quote',
      type: 'quote',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'quote_number', 'quote_date', 'valid_until', 'client_name', 'project_name', 'line_items', 'subtotal', 'vat_amount', 'total', 'terms_conditions'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Quote - {{quote_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .quote-details { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .section { margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f5f5f5; }
        .totals { text-align: right; }
        .totals table { width: 300px; margin-left: auto; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>QUOTATION</h1>
    </div>

    <div class="quote-details">
        <div>
            <p><strong>Quote Number:</strong> {{quote_number}}</p>
            <p><strong>Date:</strong> {{quote_date}}</p>
            <p><strong>Valid Until:</strong> {{valid_until}}</p>
        </div>
        <div>
            <p><strong>Client:</strong> {{client_name}}</p>
            <p><strong>Project:</strong> {{project_name}}</p>
        </div>
    </div>

    <div class="section">
        <h2>Line Items</h2>
        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                {{line_items}}
            </tbody>
        </table>
    </div>

    <div class="totals">
        <table>
            <tr>
                <td><strong>Subtotal:</strong></td>
                <td>{{subtotal}}</td>
            </tr>
            <tr>
                <td><strong>VAT ({{vat_rate}}%):</strong></td>
                <td>{{vat_amount}}</td>
            </tr>
            <tr>
                <td><strong>Total:</strong></td>
                <td>{{total}}</td>
            </tr>
        </table>
    </div>

    <div class="section">
        <h2>Terms & Conditions</h2>
        <div>{{terms_conditions}}</div>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createJobCardTemplate() {
    return {
      name: 'Default Job Card',
      type: 'job_card',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'job_number', 'project_name', 'site_address', 'tasks', 'safety_checklist', 'materials', 'contact_details'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Job Card - {{job_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .section { margin-bottom: 30px; }
        .section h2 { color: #333; border-bottom: 1px solid #ddd; padding-bottom: 5px; }
        .task-item, .material-item { margin-bottom: 10px; padding: 10px; border: 1px solid #ddd; }
        .checklist-item { display: flex; align-items: center; margin-bottom: 5px; }
        .checklist-item input { margin-right: 10px; }
        .contact-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>JOB CARD</h1>
        <p><strong>Job Number:</strong> {{job_number}}</p>
        <p><strong>Project:</strong> {{project_name}}</p>
        <p><strong>Site:</strong> {{site_address}}</p>
    </div>

    <div class="section">
        <h2>Tasks</h2>
        {{tasks}}
    </div>

    <div class="section">
        <h2>Safety Checklist</h2>
        {{safety_checklist}}
    </div>

    <div class="section">
        <h2>Materials Required</h2>
        {{materials}}
    </div>

    <div class="section">
        <h2>Contact Details</h2>
        <div class="contact-grid">
            {{contact_details}}
        </div>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createVariationOrderTemplate() {
    return {
      name: 'Default Variation Order',
      type: 'variation_order',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'vo_number', 'project_name', 'client_name', 'description', 'amount', 'reason'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Variation Order - {{vo_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .section { margin-bottom: 30px; }
        .amount { font-size: 24px; font-weight: bold; color: #d32f2f; text-align: center; padding: 20px; border: 2px solid #ddd; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>VARIATION ORDER</h1>
        <p><strong>VO Number:</strong> {{vo_number}}</p>
    </div>

    <div class="section">
        <p><strong>Project:</strong> {{project_name}}</p>
        <p><strong>Client:</strong> {{client_name}}</p>
    </div>

    <div class="section">
        <h2>Description</h2>
        <p>{{description}}</p>
    </div>

    <div class="section">
        <h2>Reason</h2>
        <p>{{reason}}</p>
    </div>

    <div class="amount">
        Variation Amount: {{amount}}
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createPurchaseOrderTemplate() {
    return {
      name: 'Default Purchase Order',
      type: 'purchase_order',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'po_number', 'supplier_name', 'supplier_address', 'order_date', 'required_date', 'line_items', 'subtotal', 'tax_amount', 'shipping_amount', 'total', 'notes'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Purchase Order - {{po_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .po-details { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .section { margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f5f5f5; }
        .totals { text-align: right; }
        .totals table { width: 300px; margin-left: auto; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>PURCHASE ORDER</h1>
    </div>

    <div class="po-details">
        <div>
            <p><strong>PO Number:</strong> {{po_number}}</p>
            <p><strong>Order Date:</strong> {{order_date}}</p>
            <p><strong>Required Date:</strong> {{required_date}}</p>
        </div>
        <div>
            <p><strong>Supplier:</strong> {{supplier_name}}</p>
            <p><strong>Address:</strong> {{supplier_address}}</p>
        </div>
    </div>

    <div class="section">
        <h2>Items</h2>
        <table>
            <thead>
                <tr>
                    <th>Item</th>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                {{line_items}}
            </tbody>
        </table>
    </div>

    <div class="totals">
        <table>
            <tr>
                <td><strong>Subtotal:</strong></td>
                <td>{{subtotal}}</td>
            </tr>
            <tr>
                <td><strong>Tax:</strong></td>
                <td>{{tax_amount}}</td>
            </tr>
            <tr>
                <td><strong>Shipping:</strong></td>
                <td>{{shipping_amount}}</td>
            </tr>
            <tr>
                <td><strong>Total:</strong></td>
                <td>{{total}}</td>
            </tr>
        </table>
    </div>

    <div class="section">
        <h2>Notes</h2>
        <p>{{notes}}</p>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createDeliveryNoteTemplate() {
    return {
      name: 'Default Delivery Note',
      type: 'delivery_note',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'dn_number', 'po_number', 'supplier_name', 'received_date', 'received_by', 'items', 'notes'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Delivery Note - {{dn_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .section { margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f5f5f5; }
        .signature { margin-top: 50px; border-top: 1px solid #ddd; padding-top: 20px; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>DELIVERY NOTE / GOODS RECEIPT</h1>
        <p><strong>DN Number:</strong> {{dn_number}}</p>
        <p><strong>PO Number:</strong> {{po_number}}</p>
    </div>

    <div class="section">
        <p><strong>Supplier:</strong> {{supplier_name}}</p>
        <p><strong>Received Date:</strong> {{received_date}}</p>
        <p><strong>Received By:</strong> {{received_by}}</p>
    </div>

    <div class="section">
        <h2>Items Received</h2>
        <table>
            <thead>
                <tr>
                    <th>Item</th>
                    <th>Description</th>
                    <th>Ordered</th>
                    <th>Received</th>
                    <th>Accepted</th>
                    <th>Rejected</th>
                    <th>Notes</th>
                </tr>
            </thead>
            <tbody>
                {{items}}
            </tbody>
        </table>
    </div>

    <div class="section">
        <h2>Notes</h2>
        <p>{{notes}}</p>
    </div>

    <div class="signature">
        <p>Received by: ___________________________ Date: _______________</p>
        <p>Supplier Representative: ___________________________ Date: _______________</p>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createCompletionCertificateTemplate() {
    return {
      name: 'Default Completion Certificate',
      type: 'completion_certificate',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'cert_number', 'project_name', 'client_name', 'completion_date', 'contract_value', 'work_description'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Completion Certificate - {{cert_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .certificate { text-align: center; padding: 50px; border: 3px solid #333; margin: 30px 0; }
        .certificate h1 { font-size: 36px; margin-bottom: 20px; }
        .certificate p { font-size: 18px; margin: 10px 0; }
        .signature { margin-top: 50px; display: flex; justify-content: space-around; }
        .sig-block { text-align: center; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT: {{company_vat}}</p>
        </div>
        <h1>COMPLETION CERTIFICATE</h1>
        <p><strong>Certificate Number:</strong> {{cert_number}}</p>
    </div>

    <div class="certificate">
        <h1>CERTIFICATE OF COMPLETION</h1>
        <p>This is to certify that the following work has been completed to the satisfaction of all parties:</p>
        <p><strong>Project:</strong> {{project_name}}</p>
        <p><strong>Client:</strong> {{client_name}}</p>
        <p><strong>Contract Value:</strong> {{contract_value}}</p>
        <p><strong>Completion Date:</strong> {{completion_date}}</p>
    </div>

    <div class="section">
        <h2>Work Description</h2>
        <p>{{work_description}}</p>
    </div>

    <div class="signature">
        <div class="sig-block">
            <p>___________________________</p>
            <p>Client Signature</p>
            <p>Date: _______________</p>
        </div>
        <div class="sig-block">
            <p>___________________________</p>
            <p>Contractor Signature</p>
            <p>Date: _______________</p>
        </div>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createInvoiceTemplate() {
    return {
      name: 'Default Invoice',
      type: 'invoice',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'invoice_number', 'invoice_date', 'due_date', 'client_name', 'client_address', 'project_name', 'line_items', 'subtotal', 'vat_rate', 'vat_amount', 'total', 'payment_terms'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Tax Invoice - {{invoice_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .invoice-details { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .section { margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f5f5f5; }
        .totals { text-align: right; }
        .totals table { width: 300px; margin-left: auto; }
        .sars-compliant { background-color: #fff3cd; padding: 10px; margin-bottom: 20px; border: 1px solid #ffeaa7; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT Number: {{company_vat}}</p>
        </div>
        <h1>TAX INVOICE</h1>
    </div>

    <div class="sars-compliant">
        <strong>SARS Compliant Tax Invoice</strong><br>
        This document serves as a tax invoice in terms of Section 20 of the Value-Added Tax Act 89 of 1991
    </div>

    <div class="invoice-details">
        <div>
            <p><strong>Invoice Number:</strong> {{invoice_number}}</p>
            <p><strong>Invoice Date:</strong> {{invoice_date}}</p>
            <p><strong>Due Date:</strong> {{due_date}}</p>
        </div>
        <div>
            <p><strong>Bill To:</strong></p>
            <p>{{client_name}}</p>
            <p>{{client_address}}</p>
            <p><strong>Project:</strong> {{project_name}}</p>
        </div>
    </div>

    <div class="section">
        <h2>Invoice Items</h2>
        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Unit Price</th>
                    <th>VAT</th>
                    <th>Total (incl. VAT)</th>
                </tr>
            </thead>
            <tbody>
                {{line_items}}
            </tbody>
        </table>
    </div>

    <div class="totals">
        <table>
            <tr>
                <td><strong>Subtotal:</strong></td>
                <td>{{subtotal}}</td>
            </tr>
            <tr>
                <td><strong>VAT ({{vat_rate}}%):</strong></td>
                <td>{{vat_amount}}</td>
            </tr>
            <tr>
                <td><strong>Total (ZAR):</strong></td>
                <td><strong>{{total}}</strong></td>
            </tr>
        </table>
    </div>

    <div class="section">
        <h2>Payment Terms</h2>
        <p>{{payment_terms}}</p>
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }

  private createCreditNoteTemplate() {
    return {
      name: 'Default Credit Note',
      type: 'credit_note',
      variables: ['company_name', 'company_reg', 'company_vat', 'footer_text', 'credit_note_number', 'original_invoice', 'issue_date', 'client_name', 'reason', 'amount', 'vat_amount', 'total'],
      content: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Credit Note - {{credit_note_number}}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .company-info { margin-bottom: 20px; }
        .credit-details { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .section { margin-bottom: 30px; }
        .amount { font-size: 24px; font-weight: bold; color: #d32f2f; text-align: center; padding: 20px; border: 2px solid #ddd; }
        .sars-compliant { background-color: #fff3cd; padding: 10px; margin-bottom: 20px; border: 1px solid #ffeaa7; }
        .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; text-align: center; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-info">
            <h1>{{company_name}}</h1>
            <p>Registration: {{company_reg}} | VAT Number: {{company_vat}}</p>
        </div>
        <h1>CREDIT NOTE</h1>
    </div>

    <div class="sars-compliant">
        <strong>SARS Compliant Credit Note</strong><br>
        This document serves as a credit note in terms of Section 20 of the Value-Added Tax Act 89 of 1991
    </div>

    <div class="credit-details">
        <div>
            <p><strong>Credit Note Number:</strong> {{credit_note_number}}</p>
            <p><strong>Original Invoice:</strong> {{original_invoice}}</p>
            <p><strong>Issue Date:</strong> {{issue_date}}</p>
        </div>
        <div>
            <p><strong>Client:</strong> {{client_name}}</p>
        </div>
    </div>

    <div class="section">
        <h2>Reason for Credit</h2>
        <p>{{reason}}</p>
    </div>

    <div class="amount">
        Credit Amount: {{amount}}<br>
        VAT: {{vat_amount}}<br>
        Total Credit (ZAR): {{total}}
    </div>

    <div class="footer">
        {{footer_text}}
    </div>
</body>
</html>
      `,
    };
  }
}

// Singleton instance
export const templateManager = new TemplateManager();