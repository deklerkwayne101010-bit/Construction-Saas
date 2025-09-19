import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/rbac'
import { reconcilePayment, getPaymentReconciliationSummary, autoReconcilePayments } from '@/lib/reconciliation-utils'
import { z } from 'zod'

// Validation schemas
const manualReconciliationSchema = z.object({
  payment_id: z.number().int().positive(),
  invoice_id: z.number().int().positive(),
  amount: z.number().positive(),
  notes: z.string().optional()
})

const autoReconciliationSchema = z.object({
  confirm: z.boolean().refine(val => val === true, {
    message: "Must confirm auto-reconciliation"
  })
})

// POST /api/payments/reconcile - Manual reconciliation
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

    // Check if it's auto-reconciliation or manual
    if (body.confirm !== undefined) {
      // Auto-reconciliation
      const validatedData = autoReconciliationSchema.parse(body)

      const result = await autoReconcilePayments(session.user.company_id)

      return NextResponse.json({
        message: 'Auto-reconciliation completed',
        result
      })
    } else {
      // Manual reconciliation
      const validatedData = manualReconciliationSchema.parse(body)

      const result = await reconcilePayment(
        session.user.company_id,
        validatedData.payment_id,
        validatedData.invoice_id,
        validatedData.amount,
        validatedData.notes
      )

      return NextResponse.json({
        message: 'Payment reconciled successfully',
        reconciliation: result
      })
    }

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    console.error('Error reconciling payment:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}

// GET /api/payments/reconcile - Get reconciliation summary
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check permissions
    if (!hasPermission(session.user.role as any, 'manage_payments')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')

    const summary = await getPaymentReconciliationSummary(
      session.user.company_id,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined
    )

    return NextResponse.json(summary)

  } catch (error) {
    console.error('Error getting reconciliation summary:', error)
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 })
  }
}