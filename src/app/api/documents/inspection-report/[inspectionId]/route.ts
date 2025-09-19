import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { templateManager } from '@/lib/template-manager';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: { inspectionId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const inspectionId = parseInt(params.inspectionId);

    // Get inspection with related data
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: {
        project: {
          include: {
            client: true,
            site: true,
          },
        },
        inspector: true,
        findings: {
          include: {
            photos: true,
          },
        },
        photos: true,
      },
    });

    if (!inspection) {
      return NextResponse.json({ error: 'Inspection not found' }, { status: 404 });
    }

    // Check if user has access to this inspection
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true },
    });

    if (!user || inspection.company_id !== user.company_id) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Get company branding
    const company = await prisma.company.findUnique({
      where: { id: inspection.company_id },
      select: {
        name: true,
        address: true,
        phone: true,
        email: true,
        default_vat_rate: true,
      },
    });

    // Format findings
    const findingsHtml = inspection.findings.map(finding => `
      <div class="finding">
        <h3>${finding.description}</h3>
        <p><strong>Severity:</strong> ${finding.severity}</p>
        <p><strong>Status:</strong> ${finding.status}</p>
        ${finding.area ? `<p><strong>Area:</strong> ${finding.area}</p>` : ''}
        ${finding.measurements ? `<p><strong>Measurements:</strong> ${JSON.stringify(finding.measurements)}</p>` : ''}
        ${finding.photos.length > 0 ? `
          <div class="finding-photos">
            ${finding.photos.map(photo => `<img src="${photo.url}" alt="Finding photo" style="max-width: 200px; margin: 5px;">`).join('')}
          </div>
        ` : ''}
      </div>
    `).join('');

    // Format photos
    const photosHtml = inspection.photos.map(photo => `
      <img src="${photo.url}" alt="Inspection photo" style="max-width: 200px; margin: 5px;">
    `).join('');

    // Prepare template data
    const templateData = {
      company_name: company?.name || '',
      company_address: company?.address || '',
      company_phone: company?.phone || '',
      company_email: company?.email || '',
      project_name: inspection.project.name,
      site_address: inspection.project.site.address,
      client_name: inspection.project.client.name,
      inspector_name: inspection.inspector?.name || 'N/A',
      inspection_date: inspection.scheduled_date.toLocaleDateString('en-ZA'),
      findings: findingsHtml,
      photos: photosHtml,
      footer_text: `${company?.name || ''} - Inspection Report Generated on ${new Date().toLocaleDateString('en-ZA')}`,
    };

    // Generate PDF
    const pdfBuffer = await templateManager.generateDocument({
      templateType: 'inspection_report',
      data: templateData,
      branding: {
        companyName: company?.name,
        footerText: templateData.footer_text,
      },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="inspection_report_${inspectionId}.pdf"`,
      },
    });

  } catch (error) {
    console.error('Inspection report generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate inspection report' },
      { status: 500 }
    );
  }
}