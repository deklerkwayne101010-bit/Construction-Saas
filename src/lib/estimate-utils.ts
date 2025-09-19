import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export interface LineItemInput {
  description?: string
  category: 'LABOR' | 'MATERIAL' | 'OVERHEAD'
  quantity: number
  unit_price: number
  cost_breakdown?: any
}

export interface EstimateCalculation {
  subtotal: number
  markup_amount: number
  discount_amount: number
  vat_amount: number
  total_amount: number
}

/**
 * Calculate VAT amount based on subtotal and VAT rate
 */
export function calculateVAT(subtotal: number, vatRate: number): number {
  return subtotal * (vatRate / 100)
}

/**
 * Calculate markup amount based on subtotal and markup percentage
 */
export function calculateMarkup(subtotal: number, markupPercentage: number): number {
  return subtotal * (markupPercentage / 100)
}

/**
 * Calculate discount amount based on subtotal and discount percentage
 */
export function calculateDiscount(subtotal: number, discountPercentage: number): number {
  return subtotal * (discountPercentage / 100)
}

/**
 * Calculate complete estimate totals including VAT, markup, and discount
 */
export function calculateEstimateTotals(
  lineItems: LineItemInput[],
  vatRate: number = 15,
  markupPercentage: number = 0,
  discountPercentage: number = 0
): EstimateCalculation {
  // Calculate subtotal from line items
  const subtotal = lineItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)

  // Apply markup to subtotal
  const markupAmount = calculateMarkup(subtotal, markupPercentage)
  const subtotalWithMarkup = subtotal + markupAmount

  // Apply discount to subtotal with markup
  const discountAmount = calculateDiscount(subtotalWithMarkup, discountPercentage)
  const subtotalAfterDiscount = subtotalWithMarkup - discountAmount

  // Calculate VAT on the final subtotal
  const vatAmount = calculateVAT(subtotalAfterDiscount, vatRate)

  // Total amount
  const totalAmount = subtotalAfterDiscount + vatAmount

  return {
    subtotal: subtotalAfterDiscount,
    markup_amount: markupAmount,
    discount_amount: discountAmount,
    vat_amount: vatAmount,
    total_amount: totalAmount
  }
}

/**
 * Get default VAT rate for a company
 */
export async function getCompanyDefaultVAT(companyId: number): Promise<number> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { default_vat_rate: true }
  })

  return company?.default_vat_rate ?? 15
}

/**
 * Generate a secure token for estimate approval
 */
export function generateApprovalToken(): string {
  return crypto.randomUUID()
}

/**
 * Validate approval token format
 */
export function isValidApprovalToken(token: string): boolean {
  // UUID v4 format validation
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(token)
}

/**
 * Create a new version of an estimate
 */
export async function createEstimateVersion(
  estimateId: number,
  userId: number,
  changes?: string
): Promise<void> {
  const estimate = await prisma.estimate.findUnique({
    where: { id: estimateId },
    include: {
      line_items: true,
      approvals: true
    }
  })

  if (!estimate) {
    throw new Error('Estimate not found')
  }

  // Create version history
  await prisma.estimateHistory.create({
    data: {
      company_id: estimate.company_id,
      estimate_id: estimateId,
      version: estimate.version,
      data: {
        estimate: estimate,
        line_items: estimate.line_items,
        approvals: estimate.approvals,
        changes: changes || 'Version created'
      },
      changed_by: userId
    }
  })

  // Increment version
  await prisma.estimate.update({
    where: { id: estimateId },
    data: { version: { increment: 1 } }
  })
}

/**
 * Get estimate version history
 */
export async function getEstimateVersions(estimateId: number) {
  return await prisma.estimateHistory.findMany({
    where: { estimate_id: estimateId },
    include: {
      user: {
        select: { id: true, name: true, email: true }
      }
    },
    orderBy: { created_at: 'desc' }
  })
}

/**
 * Restore estimate from a specific version
 */
export async function restoreEstimateVersion(
  estimateId: number,
  versionId: number,
  userId: number
): Promise<void> {
  const version = await prisma.estimateHistory.findUnique({
    where: { id: versionId }
  })

  if (!version || version.estimate_id !== estimateId) {
    throw new Error('Version not found')
  }

  const versionData = version.data as any

  // Update estimate
  await prisma.estimate.update({
    where: { id: estimateId },
    data: {
      ...versionData.estimate,
      id: estimateId, // Ensure ID doesn't change
      version: versionData.estimate.version + 1,
      updated_at: new Date()
    }
  })

  // Update line items (delete existing and create new)
  await prisma.estimateLineItem.deleteMany({
    where: { estimate_id: estimateId }
  })

  if (versionData.line_items && versionData.line_items.length > 0) {
    await prisma.estimateLineItem.createMany({
      data: versionData.line_items.map((item: any) => ({
        ...item,
        id: undefined, // Let Prisma generate new IDs
        estimate_id: estimateId
      }))
    })
  }

  // Create new version history entry
  await createEstimateVersion(estimateId, userId, `Restored from version ${version.version}`)
}

/**
 * Submit estimate for approval
 */
export async function submitEstimateForApproval(
  estimateId: number,
  approverIds: number[],
  submittedBy: number
): Promise<void> {
  const estimate = await prisma.estimate.findUnique({
    where: { id: estimateId },
    select: { company_id: true, status: true }
  })

  if (!estimate) {
    throw new Error('Estimate not found')
  }

  if (estimate.status !== 'DRAFT') {
    throw new Error('Only draft estimates can be submitted for approval')
  }

  // Create approval requests
  await prisma.approval.createMany({
    data: approverIds.map(approverId => ({
      company_id: estimate.company_id,
      estimate_id: estimateId,
      approver_id: approverId,
      status: 'PENDING'
    }))
  })

  // Update estimate status
  await prisma.estimate.update({
    where: { id: estimateId },
    data: { status: 'SENT' }
  })

  // Create version history
  await createEstimateVersion(estimateId, submittedBy, 'Submitted for approval')
}

/**
 * Approve or reject an estimate
 */
export async function processEstimateApproval(
  approvalId: number,
  status: 'APPROVED' | 'REJECTED',
  comments: string | null,
  approvedBy: number
): Promise<void> {
  const approval = await prisma.approval.findUnique({
    where: { id: approvalId },
    include: { estimate: true }
  })

  if (!approval) {
    throw new Error('Approval request not found')
  }

  if (approval.approver_id !== approvedBy) {
    throw new Error('Unauthorized to process this approval')
  }

  if (approval.status !== 'PENDING') {
    throw new Error('Approval request has already been processed')
  }

  // Update approval
  await prisma.approval.update({
    where: { id: approvalId },
    data: {
      status,
      comments,
      approved_at: new Date()
    }
  })

  // Check if all approvals are processed
  const allApprovals = await prisma.approval.findMany({
    where: { estimate_id: approval.estimate_id }
  })

  const hasRejections = allApprovals.some((a: any) => a.status === 'REJECTED')
  const allApproved = allApprovals.every((a: any) => a.status === 'APPROVED')

  if (hasRejections) {
    // If any rejection, mark estimate as rejected
    await prisma.estimate.update({
      where: { id: approval.estimate_id },
      data: { status: 'REJECTED' }
    })
  } else if (allApproved) {
    // If all approved, mark estimate as approved
    await prisma.estimate.update({
      where: { id: approval.estimate_id },
      data: { status: 'APPROVED' }
    })
  }

  // Create version history
  await createEstimateVersion(
    approval.estimate_id,
    approvedBy,
    `Approval ${status.toLowerCase()}${comments ? `: ${comments}` : ''}`
  )
}

/**
 * Get pending approvals for a user
 */
export async function getPendingApprovals(userId: number) {
  return await prisma.approval.findMany({
    where: {
      approver_id: userId,
      status: 'PENDING'
    },
    include: {
      estimate: {
        include: {
          project: {
            select: { id: true, name: true }
          },
          client: {
            select: { id: true, name: true }
          }
        }
      }
    }
  })
}

/**
 * Generate PDF URL for an estimate (placeholder - implement with actual PDF library)
 */
export async function generateEstimatePDF(estimateId: number): Promise<string> {
  const estimate = await prisma.estimate.findUnique({
    where: { id: estimateId },
    include: {
      company: true,
      project: {
        include: {
          client: true,
          site: true
        }
      },
      client: true,
      line_items: true
    }
  })

  if (!estimate) {
    throw new Error('Estimate not found')
  }

  // TODO: Implement actual PDF generation using pdfkit or puppeteer
  // For now, return a placeholder URL
  const pdfUrl = `https://api.example.com/estimates/${estimateId}/pdf`

  // Update estimate with PDF URL
  await prisma.estimate.update({
    where: { id: estimateId },
    data: { pdf_url: pdfUrl }
  })

  return pdfUrl
}

/**
 * Send estimate approval notification
 */
export async function sendEstimateNotification(
  estimateId: number,
  type: 'SUBMITTED' | 'APPROVED' | 'REJECTED',
  recipientIds: number[]
): Promise<void> {
  const estimate = await prisma.estimate.findUnique({
    where: { id: estimateId },
    include: {
      project: { select: { name: true } },
      client: { select: { name: true } }
    }
  })

  if (!estimate) {
    throw new Error('Estimate not found')
  }

  const messages = {
    SUBMITTED: `Estimate "${estimate.name}" for project "${estimate.project?.name}" has been submitted for approval.`,
    APPROVED: `Estimate "${estimate.name}" for project "${estimate.project?.name}" has been approved.`,
    REJECTED: `Estimate "${estimate.name}" for project "${estimate.project?.name}" has been rejected.`
  }

  // Create notifications
  await prisma.notification.createMany({
    data: recipientIds.map(userId => ({
      company_id: estimate.company_id,
      user_id: userId,
      type: 'EMAIL' as const,
      title: `Estimate ${type.toLowerCase()}`,
      message: messages[type]
    }))
  })
}