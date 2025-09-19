import { NextRequest } from 'next/server'
import { isValidApprovalToken, sendEstimateNotification } from '@/lib/estimate-utils'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// GET /api/public/estimates/approve/[token] - Get estimate details for client approval
export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token

    if (!isValidApprovalToken(token)) {
      return Response.json({ error: 'Invalid approval token' }, { status: 400 })
    }

    // Find estimate by approval token
    const estimate = await prisma.estimate.findFirst({
      where: { approval_token: token },
      include: {
        company: {
          select: { id: true, name: true, address: true, phone: true, email: true }
        },
        project: {
          select: { id: true, name: true, description: true }
        },
        client: {
          select: { id: true, name: true, contact_person: true, email: true }
        },
        line_items: {
          orderBy: { created_at: 'asc' }
        }
      }
    })

    if (!estimate) {
      return Response.json({ error: 'Estimate not found' }, { status: 404 })
    }

    if (estimate.status === 'APPROVED') {
      return Response.json({ error: 'Estimate has already been approved' }, { status: 400 })
    }

    return Response.json({
      estimate: {
        id: estimate.id,
        name: estimate.name,
        version: estimate.version,
        subtotal: estimate.subtotal,
        vat_rate: estimate.vat_rate,
        vat_amount: estimate.vat_amount,
        total_amount: estimate.total_amount,
        status: estimate.status,
        created_at: estimate.created_at,
        company: estimate.company,
        project: estimate.project,
        client: estimate.client,
        line_items: estimate.line_items
      }
    })
  } catch (error) {
    console.error('Error fetching estimate for approval:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/public/estimates/approve/[token] - Approve estimate with e-signature
export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token
    const body = await req.json()

    if (!isValidApprovalToken(token)) {
      return Response.json({ error: 'Invalid approval token' }, { status: 400 })
    }

    // Find estimate by approval token
    const estimate = await prisma.estimate.findFirst({
      where: { approval_token: token }
    })

    if (!estimate) {
      return Response.json({ error: 'Estimate not found' }, { status: 404 })
    }

    if (estimate.status === 'APPROVED') {
      return Response.json({ error: 'Estimate has already been approved' }, { status: 400 })
    }

    // Validate required fields for e-signature
    const { signature, full_name, email, ip_address } = body

    if (!signature || !full_name || !email) {
      return Response.json({ error: 'Signature, full name, and email are required' }, { status: 400 })
    }

    // Update estimate with approval
    await prisma.estimate.update({
      where: { id: estimate.id },
      data: {
        status: 'APPROVED',
        signed_at: new Date(),
        signed_by: `${full_name} <${email}>`
      }
    })

    // Create approval record for client
    await prisma.approval.create({
      data: {
        company_id: estimate.company_id,
        estimate_id: estimate.id,
        approver_id: 0, // Client approval, no user ID
        status: 'APPROVED',
        comments: `Approved by client: ${full_name} (${email})`,
        approved_at: new Date()
      }
    })

    // Send notification to company users
    await sendEstimateNotification(estimate.id, 'APPROVED', [/* company user IDs */])

    return Response.json({
      success: true,
      message: 'Estimate approved successfully',
      signature_details: {
        signed_by: full_name,
        signed_at: new Date().toISOString(),
        email: email,
        ip_address: ip_address
      }
    })
  } catch (error) {
    console.error('Error approving estimate:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}