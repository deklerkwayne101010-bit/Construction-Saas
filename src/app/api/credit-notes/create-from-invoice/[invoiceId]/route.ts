import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Validation schema for credit note creation
const createCreditNoteSchema = z.object({
  amount: z.number().positive(),
  reason: z.string().min(1),
  notes: z.string().optional()
})

// POST /api/credit-notes/create-from-invoice/[invoiceId] - Create credit note from invoice
export async function POST(
  req: NextRequest,
  { params }: { params: { invoiceId: string } }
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

    const invoiceId = parseInt(params.invoiceId)
    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: 'Invalid invoice ID' }, { status: 400 })
    }

    const body = await req.json()
    const validatedData = createCreditNoteSchema.parse(body)

    // Get the invoice
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        company_id: session.user.company_id
      },
      include: {
        client: true,
        project: true
      }
    })

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    }

    if (invoice.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Cannot create credit note for cancelled invoice' }, { status: 400 })
    }

    if (validatedData.amount > invoice.total_amount) {
      return NextResponse.json({
        error: 'Credit note amount cannot exceed invoice total'
      }, { status: 400 })
    }

    // Generate credit note number
    const creditNoteCount = await prisma.creditNote.count({
      where: { company_id: session.user.company_id }
    })
    const creditNoteNumber = `CN-${String(creditNoteCount + 1).padStart(4, '0')}`

    // Create credit note in a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Create the credit note
      const creditNote = await tx.creditNote.create({
        data: {
          company_id: session.user.company_id,
          invoice_id: invoiceId,
          credit_note_number: creditNoteNumber,
          status: 'ISSUED',
          amount: validatedData.amount,
          reason: validatedData.reason,
          issue_date: new Date(),
          notes: validatedData.notes,
          created_by: parseInt(session.user.id)
        }
      })

      // Update invoice balance
      const newBalanceDue = Math.max(0, invoice.balance_due - validatedData.amount)
      let newInvoiceStatus = invoice.status

      if (newBalanceDue === 0 && invoice.paid_amount >= invoice.total_amount) {
        newInvoiceStatus = 'PAID'
      } else if (newBalanceDue > 0) {
        newInvoiceStatus = 'PARTIALLY_PAID'
      }

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          balance_due: newBalanceDue,
          status: newInvoiceStatus
        }
      })

      // Log the credit note creation
      await tx.auditLog.create({
        data: {
          company_id: session.user.company_id,
          user_id: parseInt(session.user.id),
          action: 'CREATE',
          entity: 'credit_note',
          entity_id: creditNote.id,
          changes: {
            amount: validatedData.amount,
            reason: validatedData.reason,
            invoice_id: invoiceId
          }
        }
      })

      return creditNote
    })

    // Return the created credit note with invoice details
    const creditNoteWithInvoice = await prisma.creditNote.findUnique({
      where: { id: result.id },
      include: {
        invoice: {
          include: {
            client: true,
            project: true
          }
        }
      }
    })

    return NextResponse.json(creditNoteWithInvoice, { status: 201 })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    console.error('Error creating credit note:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}