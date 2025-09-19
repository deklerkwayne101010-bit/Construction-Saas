import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/rbac'
import { UserRole } from '@/types/entities'
import { PrismaClient } from '@prisma/client'
import { generateInspectionReportHTML, exportInspectionReportData, ReportTemplate } from '@/lib/inspection-report'

const prisma = new PrismaClient()

// GET /api/inspections/[id]/report - Generate inspection report
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check permissions
    if (!hasPermission(session.user.role as UserRole, 'manage_inspections') &&
        !hasPermission(session.user.role as UserRole, 'view_inspections')) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const inspectionId = parseInt(params.id)

    // Fetch inspection with related data
    const inspection = await prisma.inspection.findFirst({
      where: {
        id: inspectionId,
        company_id: session.user.company_id
      },
      include: {
        project: {
          include: {
            site: true,
            client: true
          }
        },
        inspector: true,
        findings: {
          include: {
            photos: true
          }
        },
        photos: true
      }
    })

    if (!inspection) {
      return Response.json({ error: 'Inspection not found' }, { status: 404 })
    }

    // Fetch company data
    const company = await prisma.company.findUnique({
      where: { id: session.user.company_id }
    })

    if (!company) {
      return Response.json({ error: 'Company not found' }, { status: 404 })
    }

    // Default report template
    const template: ReportTemplate = {
      companyName: company.name,
      primaryColor: '#2563eb',
      secondaryColor: '#64748b',
      fontFamily: 'Arial, sans-serif'
    }

    const reportData = {
      inspection,
      findings: inspection.findings,
      photos: inspection.photos,
      company,
      project: inspection.project,
      inspector: inspection.inspector!,
      template
    }

    // Check if PDF format is requested
    const { searchParams } = new URL(req.url)
    const format = searchParams.get('format') || 'html'

    if (format === 'json') {
      // Return JSON data for external processing
      const jsonData = exportInspectionReportData(reportData)
      return Response.json(jsonData)
    } else if (format === 'pdf') {
      // For PDF generation, return HTML that can be converted to PDF
      const htmlContent = generateInspectionReportHTML(reportData)
      return new Response(htmlContent, {
        headers: {
          'Content-Type': 'text/html',
          'Content-Disposition': `attachment; filename="inspection-report-${inspectionId}.html"`
        }
      })
    } else {
      // Return HTML report
      const htmlContent = generateInspectionReportHTML(reportData)
      return new Response(htmlContent, {
        headers: {
          'Content-Type': 'text/html'
        }
      })
    }
  } catch (error) {
    console.error('Report generation error:', error)
    return Response.json({ error: 'Failed to generate report' }, { status: 500 })
  }
}