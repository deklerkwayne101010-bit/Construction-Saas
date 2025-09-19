import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { templateManager } from '@/lib/template-manager';
import { pdfGenerator } from '@/lib/pdf-generator';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: { invoiceId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const invoiceId = parseInt(params.invoiceId);

    // Get invoice with related data
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        project: {
          include: {
            client: true,
            site: true,
          },
        },
        client: true,
        estimate: true,
        line_items: true,
        creator: true,
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    // Check if user has access to this invoice
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true },
    });

    if (!user || invoice.company_id !== user.company_id) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get company branding
    const company = await prisma.company.findUnique({
      where: { id: invoice.company_id },
      select: {
        name: true,
        address: true,
        phone: true,
        email: true,
        default_vat_rate: true,
      },
    });

    // Generate invoice number if not exists
    let invoiceNumber = invoice.invoice_number;
    if (!invoiceNumber) {
      invoiceNumber = await pdfGenerator.generateDocumentNumber(
        invoice.company_id,
        'invoice',
        'INV'
      );

      // Update invoice with generated number
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { invoice_number: invoiceNumber },
      });
    }

    // Format line items
    const lineItemsHtml = invoice.line_items.map((item: any) => `
      <tr>
        <td>${item.description}</td>
        <td>${item.quantity}</td>
        <td>R${item.unit_price.toFixed(2)}</td>
        <td>R${(item.quantity * item.unit_price).toFixed(2)}</td>
      </tr>
    `).join('');

    // Prepare template data
    const templateData = {
      company_name: company?.name || '',
      company_reg: 'Reg No: TBD', // Would come from company settings
      company_vat: `VAT No: ${company?.default_vat_rate || 15}%`,
      footer_text: `${company?.name || ''} - VAT Registered | Generated on ${new Date().toLocaleDateString('en-ZA')}`,
      invoice_number: invoiceNumber,
      invoice_date: invoice.issue_date.toLocaleDateString('en-ZA'),
      due_date: invoice.due_date.toLocaleDateString('en-ZA'),
      client_name: invoice.client.name,
      client_address: invoice.client.address || '',
      project_name: invoice.project?.name || '',
      line_items: lineItemsHtml,
      subtotal: `R${invoice.subtotal.toFixed(2)}`,
      vat_rate: `${invoice.vat_rate}%`,
      vat_amount: `R${invoice.vat_amount.toFixed(2)}`,
      total: `R${invoice.total_amount.toFixed(2)}`,
      payment_terms: invoice.payment_terms || 'Payment due within 30 days',
    };

    // Generate PDF
    const pdfBuffer = await templateManager.generateDocument({
      templateType: 'invoice',
      data: templateData,
      branding: {
        companyName: company?.name,
        companyReg: 'Reg No: TBD',
        companyVat: `VAT No: ${company?.default_vat_rate || 15}%`,
        footerText: templateData.footer_text,
      },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="invoice_${invoiceNumber}.pdf"`,
      },
    });

  } catch (error) {
    console.error('Invoice generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate invoice' },
      { status: 500 }
    );
  }
}