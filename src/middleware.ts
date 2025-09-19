import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"
import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from '../i18n';

// Create i18n middleware
const intlMiddleware = createMiddleware({
  locales: locales,
  defaultLocale: defaultLocale,
  localeDetection: true
});

export default withAuth(
  function middleware(req) {
    // First, handle i18n routing
    const intlResponse = intlMiddleware(req);
    if (intlResponse && intlResponse !== NextResponse.next()) {
      return intlResponse;
    }

    const token = req.nextauth.token
    const isAuth = !!token
    const isAuthPage = req.nextUrl.pathname.startsWith('/auth')
    const isApiAuth = req.nextUrl.pathname.startsWith('/api/auth')

    // Allow access to auth pages and API auth routes
    if (isAuthPage || isApiAuth) {
      return NextResponse.next()
    }

    // Redirect to signin if not authenticated
    if (!isAuth) {
      return NextResponse.redirect(new URL('/auth/signin', req.url))
    }

    // Check company scoping for API routes
    if (req.nextUrl.pathname.startsWith('/api/')) {
      const companyId = req.nextUrl.searchParams.get('company_id') ||
                        req.headers.get('x-company-id')

      if (companyId && parseInt(companyId) !== token.company_id) {
        return NextResponse.json(
          { error: 'Access denied: Company mismatch' },
          { status: 403 }
        )
      }
    }

    // Role-based access control for admin routes
    if (req.nextUrl.pathname.startsWith('/admin')) {
      const allowedRoles = ['OWNER', 'MANAGER']
      if (!allowedRoles.includes(token.role)) {
        return NextResponse.redirect(new URL('/dashboard', req.url))
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token
    }
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ]
}