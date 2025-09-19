import { Client } from '@/types/entities'

// Create a secure token for client authentication
export function createClientAuthToken(): string {
  return crypto.randomUUID()
}

// Validate client auth token format
export function isValidClientAuthToken(token: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(token)
}

// Send magic link email to client
export async function sendClientMagicLink(client: Client & { company?: any }, token: string): Promise<void> {
  const magicLinkUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/client/auth/verify?token=${token}`

  // TODO: Implement proper email service (SendGrid, AWS SES, etc.)
  // For now, log the magic link URL for development/testing
  console.log('=== CLIENT MAGIC LINK ===')
  console.log(`Client: ${client.name} (${client.email})`)
  console.log(`Company: ${client.company?.name || 'N/A'}`)
  console.log(`Magic Link: ${magicLinkUrl}`)
  console.log('========================')

  // In production, this would send an actual email
  // For now, we'll assume the email was sent successfully
  // throw new Error('Email service not configured')
}

// Verify client token and return client data
export async function verifyClientToken(token: string): Promise<Client | null> {
  if (!isValidClientAuthToken(token)) {
    return null
  }

  const { PrismaClient } = await import('@prisma/client')
  const prisma = new PrismaClient()

  try {
    const client = await prisma.client.findFirst({
      where: {
        magic_link_token: token,
        token_expires_at: {
          gt: new Date()
        },
        is_active: true
      },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            address: true,
            phone: true,
            email: true
          }
        }
      }
    })

    if (client) {
      // Update last login
      await prisma.client.update({
        where: { id: client.id },
        data: { last_login_at: new Date() }
      })

      // Log audit event
      await prisma.auditLog.create({
        data: {
          company_id: client.company_id,
          client_id: client.id,
          action: 'CREATE',
          entity: 'client_auth',
          entity_id: client.id,
          changes: { action: 'token_verified' }
        }
      })
    }

    return client
  } catch (error) {
    console.error('Error verifying client token:', error)
    return null
  } finally {
    await prisma.$disconnect()
  }
}

// Create client session token (JWT-like for client portal)
export function createClientSessionToken(clientId: number): string {
  const payload = {
    clientId,
    type: 'client_session',
    iat: Date.now(),
    exp: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7 days
  }

  // Simple base64 encoding (in production, use proper JWT)
  const token = Buffer.from(JSON.stringify(payload)).toString('base64')
  return token
}

// Verify client session token
export function verifyClientSessionToken(token: string): { clientId: number } | null {
  try {
    const payload = JSON.parse(Buffer.from(token, 'base64').toString())

    if (payload.type !== 'client_session' || payload.exp < Date.now()) {
      return null
    }

    return { clientId: payload.clientId }
  } catch {
    return null
  }
}