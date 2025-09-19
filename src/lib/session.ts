import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import { UserRole } from "@/lib/rbac"

export async function getSession() {
  return await getServerSession(authOptions)
}

export async function getCurrentUser() {
  const session = await getSession()
  return session?.user
}

export async function requireAuth() {
  const session = await getSession()
  if (!session) {
    redirect('/auth/signin')
  }
  return session
}

export async function requireRole(requiredRole: UserRole) {
  const session = await requireAuth()
  if (session.user.role !== requiredRole) {
    redirect('/dashboard')
  }
  return session
}

export async function requireAnyRole(requiredRoles: UserRole[]) {
  const session = await requireAuth()
  if (!requiredRoles.includes(session.user.role as UserRole)) {
    redirect('/dashboard')
  }
  return session
}

export async function requireCompanyAccess(companyId: number) {
  const session = await requireAuth()
  if (session.user.company_id !== companyId) {
    redirect('/dashboard')
  }
  return session
}

export function isAuthenticated(session: any): session is NonNullable<typeof session> {
  return !!session
}

export function hasRole(session: any, role: UserRole): boolean {
  return session?.user?.role === role
}

export function hasAnyRole(session: any, roles: UserRole[]): boolean {
  return roles.includes(session?.user?.role)
}

export function isCompanyMember(session: any, companyId: number): boolean {
  return session?.user?.company_id === companyId
}