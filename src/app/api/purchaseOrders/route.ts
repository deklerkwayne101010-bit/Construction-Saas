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

// GET /api/purchaseorders - List purchaseorders with pagination and filtering
export async function GET(req: NextRequest) {
  return purchaseordersHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/purchaseorders - Create a new purchaseorders
export async function POST(req: NextRequest) {
  const body = await req.json()
  return purchaseordersHandler.create(body, purchaseOrderSchema.create)
}