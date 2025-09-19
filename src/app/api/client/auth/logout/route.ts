import { NextRequest } from 'next/server'
import { serialize } from 'cookie'

// POST /api/client/auth/logout - Logout client
export async function POST(req: NextRequest) {
  try {
    // Clear the client session cookie
    const cookie = serialize('client_session', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0, // Expire immediately
      path: '/'
    })

    const response = Response.json({ success: true, message: 'Logged out successfully' })
    response.headers.set('Set-Cookie', cookie)

    return response
  } catch (error) {
    console.error('Error logging out client:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}