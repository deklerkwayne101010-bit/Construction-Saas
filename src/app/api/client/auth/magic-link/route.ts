import { NextRequest } from 'next/server'
import { PrismaClient } from '@prisma/client'
import { createClientAuthToken, sendClientMagicLink } from '@/lib/client-auth'

const prisma = new PrismaClient()

// POST /api/client/auth/magic-link - Send magic link to client
export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json()

    if (!email) {
      return Response.json({ error: 'Email is required' }, { status: 400 })
    }

    // Find client by email
    const client = await prisma.client.findFirst({
      where: { email, is_active: true },
      include: { company: true }
    })

    if (!client) {
      // Don't reveal if client exists or not for security
      return Response.json({
        success: true,
        message: 'If an account with this email exists, a magic link has been sent.'
      })
    }

    // Generate magic link token
    const token = createClientAuthToken()
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Update client with token
    await prisma.client.update({
      where: { id: client.id },
      data: {
        magic_link_token: token,
        token_expires_at: expiresAt,
        last_login_at: new Date()
      }
    })

    // Send magic link email
    await sendClientMagicLink(client, token)

    // Log audit event
    await prisma.auditLog.create({
      data: {
        company_id: client.company_id,
        client_id: client.id,
        action: 'CREATE',
        entity: 'client_auth',
        entity_id: client.id,
        changes: { action: 'magic_link_sent' }
      }
    })

    return Response.json({
      success: true,
      message: 'Magic link sent successfully'
    })
  } catch (error) {
    console.error('Error sending magic link:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}