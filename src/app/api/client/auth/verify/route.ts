import { NextRequest } from 'next/server'
import { verifyClientToken, createClientSessionToken } from '@/lib/client-auth'
import { serialize } from 'cookie'

// GET /api/client/auth/verify?token=... - Verify magic link token and create session
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const token = searchParams.get('token')

    if (!token) {
      return Response.json({ error: 'Token is required' }, { status: 400 })
    }

    // Verify the token
    const client = await verifyClientToken(token)

    if (!client) {
      return Response.json({ error: 'Invalid or expired token' }, { status: 400 })
    }

    // Create session token
    const sessionToken = createClientSessionToken(client.id)

    // Set session cookie
    const cookie = serialize('client_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/'
    })

    // Redirect to client dashboard
    const response = Response.redirect(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/client/dashboard`)
    response.headers.set('Set-Cookie', cookie)

    return response
  } catch (error) {
    console.error('Error verifying client token:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}