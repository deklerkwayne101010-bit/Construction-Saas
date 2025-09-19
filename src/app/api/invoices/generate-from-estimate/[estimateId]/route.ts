import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Validation schema for invoice generation
const generateInvoiceSchema = z.object({
  payment_terms: z.string().optional(),
  due_date: z.string().datetime().optional(),
  notes: z.string().optional()
})

// POST /api/invoices/generate-from-estimate/[estimateId] - Generate invoice from approved estimate
export async function POST(
  req: NextRequest,
  { params }: { params: { estimateId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check permissions
    if (!hasPermission(session.user.role as any, 'manage_invoices')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const estimateId = parseInt(params.estimateId)
    if (isNaN(estimateId)) {
      return NextResponse.json({ error: 'Invalid estimate ID' }, { status: 400 })
    }

    // Get the estimate with line items
    const estimate = await prisma.estimate.findFirst({
      where: {
        id: estimateId,
        company_id: session.user.company_id,
        status: 'APPROVED' // Only allow invoicing from approved estimates
      },
      include: {
        line_items: true,
        project: true,
        client: true
      }
    })

    if (!estimate) {
      return NextResponse.json({
        error: 'Estimate not found or not approved'
      }, { status: 404 })
    }

    // Check if invoice already exists for this estimate
    const existingInvoice = await prisma.invoice.findFirst({
      where: {
        estimate_id: estimateId,
        company_id: session.user.company_id
      }
    })

    if (existingInvoice) {
      return NextResponse.json({
        error: 'Invoice already exists for this estimate'
      }, { status: 409 })
    }

    // Parse request body
    const body = await req.json()
    const validatedData = generateInvoiceSchema.parse(body)

    // Generate invoice number
    const invoiceCount = await prisma.invoice.count({
      where: { company_id: session.user.company_id }
    })
    const invoiceNumber = `INV-${String(invoiceCount + 1).padStart(4, '0')}`

    // Calculate due date (default to 30 days from now)
    const dueDate = validatedData.due_date
      ? new Date(validatedData.due_date)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

    // Create invoice and line items in a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Create the invoice
      const invoice = await tx.invoice.create({
        data: {
          company_id: session.user.company_id,
          project_id: estimate.project_id,
          client_id: estimate.client_id || estimate.project?.client_id,
          estimate_id: estimateId,
          invoice_number: invoiceNumber,
          status: 'DRAFT',
          issue_date: new Date(),
          due_date: dueDate,
          payment_terms: validatedData.payment_terms || 'Net 30',
          subtotal: estimate.subtotal,
          vat_rate: estimate.vat_rate,
          vat_amount: estimate.vat_amount,
          discount_amount: estimate.discount_percentage * estimate.subtotal / 100,
          total_amount: estimate.total_amount,
          paid_amount: 0,
          balance_due: estimate.total_amount,
          notes: validatedData.notes,
          created_by: parseInt(session.user.id)
        }
      })

      // Create invoice line items from estimate line items
      const lineItems = estimate.line_items.map(item => ({
        company_id: session.user.company_id,
        invoice_id: invoice.id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total: item.total,
        category: item.category
      }))

      await tx.invoiceLineItem.createMany({
        data: lineItems
      })

      return invoice
    })

    // Return the created invoice with line items
    const invoiceWithItems = await prisma.invoice.findUnique({
      where: { id: result.id },
      include: {
        line_items: true,
        project: true,
        client: true,
        estimate: true
      }
    })

    return NextResponse.json(invoiceWithItems, { status: 201 })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    console.error('Error generating invoice from estimate:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}