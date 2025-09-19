import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { PaymentService } from '@/lib/payment-utils'
import { z } from 'zod'

// Validation schema for payment initiation
const initiatePaymentSchema = z.object({
  invoice_id: z.number().int().positive(),
  gateway: z.enum(['PAYFAST', 'PAYSTACK']),
  amount: z.number().positive().optional(), // Optional, defaults to invoice balance
  return_url: z.string().url().optional(),
  cancel_url: z.string().url().optional()
})

// POST /api/payments/initiate - Initiate a payment
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check permissions
    if (!hasPermission(session.user.role as any, 'manage_payments')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const validatedData = initiatePaymentSchema.parse(body)

    // Get the invoice
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: validatedData.invoice_id,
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

    if (invoice.status === 'PAID') {
      return NextResponse.json({ error: 'Invoice is already paid' }, { status: 400 })
    }

    // Calculate payment amount (use provided amount or remaining balance)
    const paymentAmount = validatedData.amount || invoice.balance_due

    if (paymentAmount <= 0) {
      return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 })
    }

    if (paymentAmount > invoice.balance_due) {
      return NextResponse.json({
        error: 'Payment amount exceeds outstanding balance'
      }, { status: 400 })
    }

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        company_id: session.user.company_id,
        invoice_id: invoice.id,
        amount: paymentAmount,
        status: 'PENDING',
        method: validatedData.gateway,
        gateway: validatedData.gateway,
        processed_by: parseInt(session.user.id)
      }
    })

    // Prepare payment data for gateway
    const paymentData = {
      amount: paymentAmount,
      currency: 'ZAR',
      invoiceId: invoice.id,
      description: `Payment for Invoice ${invoice.invoice_number}`,
      customerEmail: invoice.client?.email,
      customerName: invoice.client?.name,
      returnUrl: validatedData.return_url,
      cancelUrl: validatedData.cancel_url
    }

    // Process payment with selected gateway
    const gatewayResponse = await PaymentService.processPayment(
      session.user.company_id,
      validatedData.gateway,
      paymentData
    )

    // Update payment with gateway response
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        gateway_response: gatewayResponse,
        transaction_id: gatewayResponse.reference || gatewayResponse.m_payment_id
      }
    })

    return NextResponse.json({
      payment_id: payment.id,
      gateway_response: gatewayResponse,
      payment_url: gatewayResponse.authorization_url || gatewayResponse.paymentUrl
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    console.error('Error initiating payment:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}