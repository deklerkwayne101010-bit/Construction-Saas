import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { companySchema } from '@/lib/validation'

// Create API handler for companies
const companyHandler = new ApiHandler('company', {
  list: ['manage_company'],
  create: ['manage_company'],
  read: ['manage_company'],
  update: ['manage_company'],
  delete: ['manage_company']
})

// GET /api/companies/[id] - Get a single company
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return companyHandler.get(params.id)
}

// PUT /api/companies/[id] - Update a company
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return companyHandler.update(params.id, body, companySchema.update)
}

// DELETE /api/companies/[id] - Delete a company
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return companyHandler.delete(params.id)
}