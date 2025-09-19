import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission, UserRole } from '@/lib/rbac'
import { generateApprovalToken, sendEstimateNotification } from '@/lib/estimate-utils'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// POST /api/estimates/[id]/approve - Send estimate for client approval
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

    // Check if user has access to this estimate
    const estimate = await prisma.estimate.findFirst({
      where: {
        id: estimateId,
        company_id: session.user.company_id
      },
      include: {
        client: true,
        project: true
      }
    })

    if (!estimate) {
      return Response.json({ error: 'Estimate not found' }, { status: 404 })
    }

    if (!estimate.client) {
      return Response.json({ error: 'Estimate must have a client assigned' }, { status: 400 })
    }

    // Generate approval token
    const approvalToken = generateApprovalToken()

    // Update estimate with approval token
    await prisma.estimate.update({
      where: { id: estimateId },
      data: {
        approval_token: approvalToken,
        status: 'SENT'
      }
    })

    // Send notification to client (in a real app, this would send an email)
    await sendEstimateNotification(estimateId, 'SUBMITTED', [/* client user IDs */])

    // Generate approval URL
    const approvalUrl = `${process.env.NEXTAUTH_URL}/estimates/approve/${approvalToken}`

    return Response.json({
      success: true,
      approval_url: approvalUrl,
      message: 'Estimate sent for client approval'
    })
  } catch (error) {
    console.error('Error sending estimate for approval:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}