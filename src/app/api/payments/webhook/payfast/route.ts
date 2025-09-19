import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PaymentService } from '@/lib/payment-utils'

// POST /api/payments/webhook/payfast - Handle PayFast payment notifications
export async function POST(req: NextRequest) {
  try {
    const body = await req.text()
    const params = new URLSearchParams(body)
    const notification = Object.fromEntries(params.entries())

    console.log('PayFast webhook received:', notification)

    // Extract invoice ID from custom fields
    const invoiceId = parseInt(notification.custom_str1)
    if (!invoiceId || isNaN(invoiceId)) {
      console.error('Invalid invoice ID in PayFast webhook')
      return NextResponse.json({ error: 'Invalid invoice ID' }, { status: 400 })
    }

    // Get invoice and company
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { client: true }
    })

    if (!invoice) {
      console.error('Invoice not found:', invoiceId)
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    }

    // Verify payment with PayFast
    const isValid = await PaymentService.verifyPayment(
      invoice.company_id,
      'PAYFAST',
      notification
    )

    if (!isValid) {
      console.error('Invalid PayFast signature')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    // Process payment based on status
    const paymentStatus = notification.payment_status
    const amountPaid = parseFloat(notification.amount_gross)

    // Find the corresponding payment record
    const payment = await prisma.payment.findFirst({
      where: {
        invoice_id: invoiceId,
        transaction_id: notification.m_payment_id,
        status: 'PENDING'
      }
    })

    if (!payment) {
      console.error('Payment record not found')
      return NextResponse.json({ error: 'Payment record not found' }, { status: 404 })
    }

    await prisma.$transaction(async (tx: any) => {
      if (paymentStatus === 'COMPLETE') {
        // Update payment status
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'COMPLETED',
            payment_date: new Date(),
            gateway_response: notification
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
          where: { id: invoiceId },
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
              gateway: 'PAYFAST'
            }
          }
        })

      } else if (paymentStatus === 'FAILED' || paymentStatus === 'CANCELLED') {
        // Update payment status to failed
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'FAILED',
            gateway_response: notification
          }
        })
      }
    })

    return NextResponse.json({ message: 'Payment processed successfully' })

  } catch (error) {
    console.error('Error processing PayFast webhook:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}