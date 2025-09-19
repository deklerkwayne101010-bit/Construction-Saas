import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission, UserRole } from '@/lib/rbac'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// GET /api/estimates/[id]/line-items - Get line items for an estimate
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const estimateId = parseInt(params.id)

    // Check if user has access to this estimate
    const estimate = await prisma.estimate.findFirst({
      where: {
        id: estimateId,
        company_id: session.user.company_id
      }
    })

    if (!estimate) {
      return Response.json({ error: 'Estimate not found' }, { status: 404 })
    }

    const lineItems = await prisma.estimateLineItem.findMany({
      where: { estimate_id: estimateId },
      orderBy: { created_at: 'asc' }
    })

    return Response.json({ data: lineItems })
  } catch (error) {
    console.error('Error fetching line items:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/estimates/[id]/line-items - Add line item to estimate
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!hasPermission(session.user.role as UserRole, 'manage_estimates')) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const estimateId = parseInt(params.id)
    const body = await req.json()

    // Check if user has access to this estimate
    const estimate = await prisma.estimate.findFirst({
      where: {
        id: estimateId,
        company_id: session.user.company_id
      }
    })

    if (!estimate) {
      return Response.json({ error: 'Estimate not found' }, { status: 404 })
    }

    const lineItem = await prisma.estimateLineItem.create({
      data: {
        company_id: session.user.company_id,
        estimate_id: estimateId,
        description: body.description,
        category: body.category,
        quantity: body.quantity,
        unit_price: body.unit_price,
        total: body.quantity * body.unit_price,
        cost_breakdown: body.cost_breakdown
      }
    })

    // Recalculate estimate totals
    await updateEstimateTotals(estimateId)

    return Response.json({ data: lineItem }, { status: 201 })
  } catch (error) {
    console.error('Error creating line item:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Helper function to recalculate estimate totals
async function updateEstimateTotals(estimateId: number) {
  const lineItems = await prisma.estimateLineItem.findMany({
    where: { estimate_id: estimateId }
  })

  const estimate = await prisma.estimate.findUnique({
    where: { id: estimateId }
  })

  if (!estimate) return

  const subtotal = lineItems.reduce((sum: number, item: any) => sum + item.total, 0)
  const markupAmount = (subtotal * estimate.markup_percentage) / 100
  const subtotalWithMarkup = subtotal + markupAmount
  const discountAmount = (subtotalWithMarkup * estimate.discount_percentage) / 100
  const subtotalAfterDiscount = subtotalWithMarkup - discountAmount
  const vatAmount = (subtotalAfterDiscount * estimate.vat_rate) / 100
  const totalAmount = subtotalAfterDiscount + vatAmount

  await prisma.estimate.update({
    where: { id: estimateId },
    data: {
      subtotal: subtotalAfterDiscount,
      vat_amount: vatAmount,
      total_amount: totalAmount
    }
  })
}