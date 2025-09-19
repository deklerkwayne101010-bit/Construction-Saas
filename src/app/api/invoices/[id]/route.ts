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

// GET /api/invoices/[id] - Get a single invoices
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return invoicesHandler.get(params.id)
}

// PUT /api/invoices/[id] - Update a invoices
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return invoicesHandler.update(params.id, body, invoiceSchema.update)
}

// DELETE /api/invoices/[id] - Delete a invoices
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return invoicesHandler.delete(params.id)
}