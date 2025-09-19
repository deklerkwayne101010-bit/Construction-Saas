import { prisma } from './prisma'

// Reconciliation types
export interface ReconciliationResult {
  matched: number
  unmatched: number
  discrepancies: Array<{
    paymentId: number
    invoiceId: number
    expectedAmount: number
    actualAmount: number
    difference: number
  }>
}

export interface PaymentReconciliation {
  paymentId: number
  invoiceId: number
  amount: number
  status: 'MATCHED' | 'PARTIAL' | 'OVERPAID' | 'UNMATCHED'
  notes?: string
}

// Manual payment reconciliation
export async function reconcilePayment(
  companyId: number,
  paymentId: number,
  invoiceId: number,
  amount: number,
  notes?: string
): Promise<PaymentReconciliation> {
  const payment = await prisma.payment.findFirst({
    where: {
      id: paymentId,
      company_id: companyId
    }
  })

  if (!payment) {
    throw new Error('Payment not found')
  }

  const invoice = await prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      company_id: companyId
    }
  })

  if (!invoice) {
    throw new Error('Invoice not found')
  }

  // Determine reconciliation status
  let status: 'MATCHED' | 'PARTIAL' | 'OVERPAID' | 'UNMATCHED' = 'UNMATCHED'

  if (amount === invoice.balance_due) {
    status = 'MATCHED'
  } else if (amount < invoice.balance_due) {
    status = 'PARTIAL'
  } else if (amount > invoice.balance_due) {
    status = 'OVERPAID'
  }

  // Update payment with reconciliation info
  await prisma.payment.update({
    where: { id: paymentId },
    data: {
      notes: notes || payment.notes,
      gateway_response: {
        ...payment.gateway_response,
        reconciled_amount: amount,
        reconciled_invoice: invoiceId,
        reconciliation_status: status,
        reconciliation_date: new Date()
      }
    }
  })

  // If fully matched, update invoice status
  if (status === 'MATCHED') {
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'PAID',
        paid_amount: invoice.total_amount,
        balance_due: 0
      }
    })
  } else if (status === 'PARTIAL') {
    const newPaidAmount = invoice.paid_amount + amount
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'PARTIALLY_PAID',
        paid_amount: newPaidAmount,
        balance_due: invoice.total_amount - newPaidAmount
      }
    })
  }

  return {
    paymentId,
    invoiceId,
    amount,
    status,
    notes
  }
}

// Bulk reconciliation for payments
export async function reconcilePaymentsBulk(
  companyId: number,
  reconciliations: Array<{
    paymentId: number
    invoiceId: number
    amount: number
    notes?: string
  }>
): Promise<ReconciliationResult> {
  let matched = 0
  let unmatched = 0
  const discrepancies: Array<{
    paymentId: number
    invoiceId: number
    expectedAmount: number
    actualAmount: number
    difference: number
  }> = []

  for (const rec of reconciliations) {
    try {
      const result = await reconcilePayment(
        companyId,
        rec.paymentId,
        rec.invoiceId,
        rec.amount,
        rec.notes
      )

      if (result.status === 'MATCHED') {
        matched++
      } else {
        unmatched++
        // Check for discrepancies
        const invoice = await prisma.invoice.findUnique({
          where: { id: rec.invoiceId }
        })
        if (invoice) {
          const difference = rec.amount - invoice.balance_due
          if (Math.abs(difference) > 0.01) { // Allow for small rounding differences
            discrepancies.push({
              paymentId: rec.paymentId,
              invoiceId: rec.invoiceId,
              expectedAmount: invoice.balance_due,
              actualAmount: rec.amount,
              difference
            })
          }
        }
      }
    } catch (error) {
      console.error(`Failed to reconcile payment ${rec.paymentId}:`, error)
      unmatched++
    }
  }

  return {
    matched,
    unmatched,
    discrepancies
  }
}

// Get unreconciled payments
export async function getUnreconciledPayments(companyId: number) {
  return await prisma.payment.findMany({
    where: {
      company_id: companyId,
      status: 'COMPLETED',
      gateway_response: {
        path: ['reconciled_invoice'],
        equals: null
      }
    },
    include: {
      invoice: {
        include: {
          client: true,
          project: true
        }
      }
    },
    orderBy: {
      payment_date: 'desc'
    }
  })
}

// Get payment summary for reconciliation
export async function getPaymentReconciliationSummary(
  companyId: number,
  startDate?: Date,
  endDate?: Date
) {
  const whereClause: any = {
    company_id: companyId
  }

  if (startDate && endDate) {
    whereClause.payment_date = {
      gte: startDate,
      lte: endDate
    }
  }

  const payments = await prisma.payment.findMany({
    where: whereClause,
    include: {
      invoice: true
    }
  })

  const summary = {
    totalPayments: payments.length,
    totalAmount: payments.reduce((sum: number, p: any) => sum + p.amount, 0),
    completedPayments: payments.filter(p => p.status === 'COMPLETED').length,
    pendingPayments: payments.filter(p => p.status === 'PENDING').length,
    failedPayments: payments.filter(p => p.status === 'FAILED').length,
    reconciledPayments: payments.filter(p =>
      p.gateway_response &&
      (p.gateway_response as any).reconciled_invoice
    ).length,
    unreconciledPayments: payments.filter(p =>
      p.status === 'COMPLETED' &&
      (!p.gateway_response || !(p.gateway_response as any).reconciled_invoice)
    ).length
  }

  return {
    summary,
    payments: payments.slice(0, 50) // Return first 50 for display
  }
}

// Auto-reconcile payments based on amount matching
export async function autoReconcilePayments(companyId: number): Promise<ReconciliationResult> {
  const unreconciledPayments = await getUnreconciledPayments(companyId)

  const reconciliations: Array<{
    paymentId: number
    invoiceId: number
    amount: number
  }> = []

  for (const payment of unreconciledPayments) {
    if (!payment.invoice) continue

    // Find invoices with matching outstanding amounts
    const matchingInvoices = await prisma.invoice.findMany({
      where: {
        company_id: companyId,
        client_id: payment.invoice.client_id,
        balance_due: payment.amount,
        status: {
          in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE']
        }
      }
    })

    if (matchingInvoices.length === 1) {
      // Exact match found
      reconciliations.push({
        paymentId: payment.id,
        invoiceId: matchingInvoices[0].id,
        amount: payment.amount
      })
    }
  }

  return await reconcilePaymentsBulk(companyId, reconciliations)
}