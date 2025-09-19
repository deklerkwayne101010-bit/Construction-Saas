import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { invoiceSchema } from '@/lib/validation'

// Create API handler for invoices
const invoicesHandler = new ApiHandler('invoices', {
  list: ["manage_invoices"],
  create: ["manage_invoices"],
  read: ["manage_invoices"],
  update: ["manage_invoices"],
  delete: ["manage_invoices"]
})

// GET /api/invoices - List invoices with pagination and filtering
export async function GET(req: NextRequest) {
  return invoicesHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/invoices - Create a new invoices
export async function POST(req: NextRequest) {
  const body = await req.json()
  return invoicesHandler.create(body, invoiceSchema.create)
}