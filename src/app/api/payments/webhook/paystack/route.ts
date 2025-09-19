import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PaymentService } from '@/lib/payment-utils'

// POST /api/payments/webhook/paystack - Handle Paystack payment notifications
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { event, data } = body

    console.log('Paystack webhook received:', event, data)

    if (event !== 'charge.success') {
      return NextResponse.json({ message: 'Event not handled' })
    }

    // Extract invoice ID from metadata
    const invoiceId = data.metadata?.invoice_id
    if (!invoiceId) {
      console.error('Invalid invoice ID in Paystack webhook')
      return NextResponse.json({ error: 'Invalid invoice ID' }, { status: 400 })
    }

    // Get invoice and company
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(invoiceId) },
      include: { client: true }
    })

    if (!invoice) {
      console.error('Invoice not found:', invoiceId)
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    }

    // Verify payment with Paystack
    const verification = await PaymentService.verifyPayment(
      invoice.company_id,
      'PAYSTACK',
      { reference: data.reference }
    )

    if (!verification || verification.status !== 'success') {
      console.error('Payment verification failed')
      return NextResponse.json({ error: 'Payment verification failed' }, { status: 400 })
    }

    // Process payment
    const amountPaid = verification.amount / 100 // Convert from kobo to rand

    // Find the corresponding payment record
    const payment = await prisma.payment.findFirst({
      where: {
        invoice_id: parseInt(invoiceId),
        transaction_id: data.reference,
        status: 'PENDING'
      }
    })

    if (!payment) {
      console.error('Payment record not found')
      return NextResponse.json({ error: 'Payment record not found' }, { status: 404 })
    }

    await prisma.$transaction(async (tx: any) => {
      // Update payment status
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'COMPLETED',
          payment_date: new Date(),
          gateway_response: verification
        }
      })

      // Update invoice
      const newPaidAmount = invoice.paid_amount + amountPaid
      const newBalanceDue = Math.max(0, invoice.total_amount - newPaidAmount)

      let newInvoiceStatus = invoice.status
      if (newBalanceDue === 0) {
        newInvoiceStatus = 'PAID'
      } else if (newBalanceDue < invoice.total_amount) {
        newInvoiceStatus = 'PARTIALLY_PAID'
      }

      await tx.invoice.update({
        where: { id: parseInt(invoiceId) },
        data: {
          paid_amount: newPaidAmount,
          balance_due: newBalanceDue,
          status: newInvoiceStatus
        }
      })

      // Log the payment
      await tx.auditLog.create({
        data: {
          company_id: invoice.company_id,
          user_id: payment.processed_by || 1, // Default to system user
          action: 'CREATE',
          entity: 'payment',
          entity_id: payment.id,
          changes: {
            amount: amountPaid,
            status: 'COMPLETED',
            gateway: 'PAYSTACK'
          }
        }
      })
    })

    return NextResponse.json({ message: 'Payment processed successfully' })

  } catch (error) {
    console.error('Error processing Paystack webhook:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}