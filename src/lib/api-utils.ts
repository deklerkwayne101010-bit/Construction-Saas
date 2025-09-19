import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { hasPermission, UserRole } from '@/lib/rbac'
import { PrismaClient } from '@prisma/client'
import { z, ZodError } from 'zod'
import { AuditLogger } from './audit-logger'

const prisma = new PrismaClient()

// Pagination types
export interface PaginationOptions {
  page?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

// Filtering types
export interface FilterOptions {
  [key: string]: any
}

// Common CRUD operations
export class ApiHandler {
  constructor(
    private model: keyof PrismaClient,
    private permissions: {
      list?: string[]
      create?: string[]
      read?: string[]
      update?: string[]
      delete?: string[]
    }
  ) {}

  async list(
    req: NextRequest,
    options: {
      filters?: FilterOptions
      include?: any
      where?: any
    } = {}
  ): Promise<NextResponse> {
    try {
      const session = await getServerSession(authOptions)
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Check permissions
      if (this.permissions.list && !hasPermission(session.user.role as UserRole, this.permissions.list[0])) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const { searchParams } = new URL(req.url)
      const page = parseInt(searchParams.get('page') || '1')
      const limit = parseInt(searchParams.get('limit') || '10')
      const sortBy = searchParams.get('sortBy') || 'created_at'
      const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc'

      // Build where clause with company scoping
      const where = {
        company_id: session.user.company_id,
        ...options.where,
        ...options.filters
      }

      const skip = (page - 1) * limit

      const [data, total] = await Promise.all([
        (prisma[this.model] as any).findMany({
          where,
          include: options.include,
          skip,
          take: limit,
          orderBy: { [sortBy]: sortOrder }
        }),
        (prisma[this.model] as any).count({ where })
      ])

      const totalPages = Math.ceil(total / limit)

      return NextResponse.json({
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages
        }
      })
    } catch (error) {
      console.error(`Error listing ${String(this.model)}:`, error)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
  }

  async get(
    id: string,
    options: { include?: any } = {}
  ): Promise<NextResponse> {
    try {
      const session = await getServerSession(authOptions)
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Check permissions
      if (this.permissions.read && !hasPermission(session.user.role as UserRole, this.permissions.read[0])) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const data = await (prisma[this.model] as any).findFirst({
        where: {
          id: parseInt(id),
          company_id: session.user.company_id
        },
        include: options.include
      })

      if (!data) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
      }

      return NextResponse.json(data)
    } catch (error) {
      console.error(`Error getting ${String(this.model)}:`, error)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
  }

  async create(
    data: any,
    schema: z.ZodSchema,
    options: { include?: any } = {}
  ): Promise<NextResponse> {
    try {
      const session = await getServerSession(authOptions)
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Check permissions
      if (this.permissions.create && !hasPermission(session.user.role as UserRole, this.permissions.create[0])) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      // Validate data
      const validatedData = schema.parse(data)

      // Add company_id and audit fields
      const createData = {
        ...validatedData,
        company_id: session.user.company_id,
        created_at: new Date(),
        updated_at: new Date()
      }

      const result = await (prisma[this.model] as any).create({
        data: createData,
        include: options.include
      })

      // Audit log
      await logAudit(parseInt(session.user.id), 'CREATE', String(this.model), result.id, createData)

      return NextResponse.json(result, { status: 201 })
    } catch (error) {
      if (error instanceof ZodError) {
        return NextResponse.json({ error: 'Validation error', details: error.issues }, { status: 400 })
      }
      console.error(`Error creating ${String(this.model)}:`, error)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
  }

  async update(
    id: string,
    data: any,
    schema: z.ZodSchema,
    options: { include?: any } = {}
  ): Promise<NextResponse> {
    try {
      const session = await getServerSession(authOptions)
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Check permissions
      if (this.permissions.update && !hasPermission(session.user.role as UserRole, this.permissions.update[0])) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      // Validate data
      const validatedData = schema.parse(data)

      // Get existing record for audit
      const existing = await (prisma[this.model] as any).findFirst({
        where: {
          id: parseInt(id),
          company_id: session.user.company_id
        }
      })

      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
      }

      const updateData = {
        ...validatedData,
        updated_at: new Date()
      }

      const result = await (prisma[this.model] as any).update({
        where: { id: parseInt(id) },
        data: updateData,
        include: options.include
      })

      // Audit log
      await logAudit(parseInt(session.user.id), 'UPDATE', String(this.model), result.id, updateData, existing)

      return NextResponse.json(result)
    } catch (error) {
      if (error instanceof ZodError) {
        return NextResponse.json({ error: 'Validation error', details: error.issues }, { status: 400 })
      }
      console.error(`Error updating ${String(this.model)}:`, error)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
  }

  async delete(id: string): Promise<NextResponse> {
    try {
      const session = await getServerSession(authOptions)
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }

      // Check permissions
      if (this.permissions.delete && !hasPermission(session.user.role as UserRole, this.permissions.delete[0])) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      // Get existing record for audit
      const existing = await (prisma[this.model] as any).findFirst({
        where: {
          id: parseInt(id),
          company_id: session.user.company_id
        }
      })

      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
      }

      await (prisma[this.model] as any).delete({
        where: { id: parseInt(id) }
      })

      // Audit log
      await logAudit(parseInt(session.user.id), 'DELETE', String(this.model), parseInt(id), null, existing)

      return NextResponse.json({ message: 'Deleted successfully' })
    } catch (error) {
      console.error(`Error deleting ${String(this.model)}:`, error)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
  }
}

// Audit logging utility
export async function logAudit(
  userId: number,
  action: 'CREATE' | 'UPDATE' | 'DELETE',
  entity: string,
  entityId: number,
  changes: any,
  oldData?: any
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) return

    let auditChanges: any = null;

    if (action === 'CREATE') {
      auditChanges = { new: changes };
    } else if (action === 'UPDATE') {
      auditChanges = {
        old: oldData,
        new: changes,
        diff: AuditLogger.calculateDiff(oldData || {}, changes || {})
      };
    } else if (action === 'DELETE') {
      auditChanges = { deleted: oldData };
    }

    await AuditLogger.log({
      companyId: session.user.company_id,
      userId: userId,
      action,
      entity,
      entityId,
      changes: auditChanges,
    });
  } catch (error) {
    console.error('Error logging audit:', error)
  }
}

// Common validation schemas
export const commonSchemas = {
  id: z.number().int().positive(),
  email: z.string().email(),
  phone: z.string().optional(),
  address: z.string().optional(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  date: z.string().datetime().or(z.date()),
  amount: z.number().positive(),
  quantity: z.number().positive(),
  status: z.string(),
  notes: z.string().optional()
}

// Pagination helper
export function getPaginationParams(searchParams: URLSearchParams): PaginationOptions {
  return {
    page: parseInt(searchParams.get('page') || '1'),
    limit: parseInt(searchParams.get('limit') || '10'),
    sortBy: searchParams.get('sortBy') || 'created_at',
    sortOrder: (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc'
  }
}

// Filtering helper
export function buildFilters(searchParams: URLSearchParams, allowedFilters: string[]): FilterOptions {
  const filters: FilterOptions = {}

  for (const [key, value] of searchParams.entries()) {
    if (allowedFilters.includes(key) && value) {
      // Try to parse as number, boolean, or keep as string
      if (!isNaN(Number(value))) {
        filters[key] = Number(value)
      } else if (value === 'true' || value === 'false') {
        filters[key] = value === 'true'
      } else {
        filters[key] = value
      }
    }
  }

  return filters
}