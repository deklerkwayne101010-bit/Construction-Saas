import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { purchaseOrderSchema } from '@/lib/validation'

// Create API handler for purchaseorders
const purchaseordersHandler = new ApiHandler('purchaseorders', {
  list: ["manage_purchase_orders"],
  create: ["manage_purchase_orders"],
  read: ["manage_purchase_orders"],
  update: ["manage_purchase_orders"],
  delete: ["manage_purchase_orders"]
})

// GET /api/purchaseorders/[id] - Get a single purchaseorders
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return purchaseordersHandler.get(params.id)
}

// PUT /api/purchaseorders/[id] - Update a purchaseorders
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return purchaseordersHandler.update(params.id, body, purchaseOrderSchema.update)
}

// DELETE /api/purchaseorders/[id] - Delete a purchaseorders
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return purchaseordersHandler.delete(params.id)
}