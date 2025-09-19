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

// GET /api/companies - List companies with pagination and filtering
export async function GET(req: NextRequest) {
  return companyHandler.list(req, {
    filters: ['name', 'email']
  })
}

// POST /api/companies - Create a new company
export async function POST(req: NextRequest) {
  const body = await req.json()
  return companyHandler.create(body, companySchema.create)
}