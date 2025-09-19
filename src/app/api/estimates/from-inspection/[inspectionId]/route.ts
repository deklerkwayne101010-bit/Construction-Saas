import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission, UserRole } from '@/lib/rbac'
import { estimateSchema } from '@/lib/validation'
import { calculateEstimateTotals, getCompanyDefaultVAT } from '@/lib/estimate-utils'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// POST /api/estimates/from-inspection/[inspectionId] - Create estimate from inspection findings
export async function POST(
  req: NextRequest,
  { params }: { params: { inspectionId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check permissions
    if (!hasPermission(session.user.role as UserRole, 'manage_estimates')) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const inspectionId = parseInt(params.inspectionId)
    const body = await req.json()

    // Validate request body
    const validatedData = estimateSchema.create.parse(body)

    // Get inspection with findings
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: {
        findings: {
          include: {
            photos: true
          }
        },
        project: {
          include: {
            client: true
          }
        },
        company: true
      }
    })

    if (!inspection) {
      return Response.json({ error: 'Inspection not found' }, { status: 404 })
    }

    // Check company access
    if (session.user.company_id !== inspection.company_id) {
      return Response.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Get company default VAT rate
    const defaultVatRate = await getCompanyDefaultVAT(inspection.company_id)

    // Generate line items from inspection findings
    const lineItems = inspection.findings.map((finding: any) => ({
      description: `${finding.description}${finding.area ? ` - ${finding.area}` : ''}`,
      category: 'LABOR' as const, // Default to labor, can be updated later
      quantity: 1, // Default quantity, can be updated
      unit_price: 0, // To be set by estimator
      cost_breakdown: {
        severity: finding.severity,
        measurements: finding.measurements,
        photos_count: finding.photos.length
      }
    }))

    // Calculate totals (will be 0 initially since unit_price is 0)
    const calculations = calculateEstimateTotals(
      lineItems,
      validatedData.vat_rate ?? defaultVatRate,
      validatedData.markup_percentage ?? 0,
      validatedData.discount_percentage ?? 0
    )

    // Create estimate
    const estimate = await prisma.estimate.create({
      data: {
        company_id: inspection.company_id,
        project_id: inspection.project_id,
        client_id: validatedData.client_id ?? inspection.project.client_id,
        name: validatedData.name,
        vat_rate: validatedData.vat_rate ?? defaultVatRate,
        markup_percentage: validatedData.markup_percentage ?? 0,
        discount_percentage: validatedData.discount_percentage ?? 0,
        subtotal: calculations.subtotal,
        vat_amount: calculations.vat_amount,
        total_amount: calculations.total_amount,
        status: 'DRAFT'
      }
    })

    // Create line items
    if (validatedData.line_items && validatedData.line_items.length > 0) {
      await prisma.estimateLineItem.createMany({
        data: validatedData.line_items.map(item => ({
          company_id: inspection.company_id,
          estimate_id: estimate.id,
          description: item.description,
          category: item.category,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total: item.quantity * item.unit_price,
          cost_breakdown: item.cost_breakdown
        }))
      })
    } else {
      // Create default line items from findings
      await prisma.estimateLineItem.createMany({
        data: lineItems.map((item: any) => ({
          company_id: inspection.company_id,
          estimate_id: estimate.id,
          description: item.description || 'Inspection finding',
          category: item.category,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total: item.total,
          cost_breakdown: item.cost_breakdown
        }))
      })
    }

    // Recalculate totals if line items were provided
    if (validatedData.line_items && validatedData.line_items.length > 0) {
      const finalCalculations = calculateEstimateTotals(
        validatedData.line_items,
        validatedData.vat_rate ?? defaultVatRate,
        validatedData.markup_percentage ?? 0,
        validatedData.discount_percentage ?? 0
      )

      await prisma.estimate.update({
        where: { id: estimate.id },
        data: {
          subtotal: finalCalculations.subtotal,
          vat_amount: finalCalculations.vat_amount,
          total_amount: finalCalculations.total_amount
        }
      })
    }

    return Response.json({
      success: true,
      data: estimate,
      message: 'Estimate created successfully from inspection'
    })

  } catch (error) {
    console.error('Error creating estimate from inspection:', error)
    return Response.json(
      { error: 'Failed to create estimate from inspection' },
      { status: 500 }
    )
  }
}