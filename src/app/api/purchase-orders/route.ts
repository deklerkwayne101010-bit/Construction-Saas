import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { purchaseOrderSchema } from '@/lib/validation'

// Create API handler for purchase orders
const poHandler = new ApiHandler('purchaseOrder', {
  list: ['manage_purchase_orders'],
  create: ['manage_purchase_orders'],
  read: ['manage_purchase_orders'],
  update: ['manage_purchase_orders'],
  delete: ['manage_purchase_orders']
})

// GET /api/purchase-orders - List purchase orders with pagination and filtering
export async function GET(req: NextRequest) {
  return poHandler.list(req, {
    filters: ['supplier_id', 'project_id', 'status', 'order_date'],
    include: {
      supplier: true,
      project: true,
      creator: true,
      approver: true,
      items: {
        include: {
          material: true
        }
      },
      approvals: {
        include: {
          approver: true
        },
        orderBy: {
          created_at: 'desc'
        }
      }
    }
  })
}

// POST /api/purchase-orders - Create a new purchase order
export async function POST(req: NextRequest) {
  const body = await req.json()
  return poHandler.create(body, purchaseOrderSchema.create, {
    include: {
      supplier: true,
      project: true,
      creator: true,
      items: {
        include: {
          material: true
        }
      }
    }
  })
}