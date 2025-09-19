import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { purchaseOrderSchema } from '@/lib/validation'

// Create API handler for individual purchase orders
const poHandler = new ApiHandler('purchaseOrder', {
  list: ['manage_purchase_orders'],
  create: ['manage_purchase_orders'],
  read: ['manage_purchase_orders'],
  update: ['manage_purchase_orders'],
  delete: ['manage_purchase_orders']
})

// GET /api/purchase-orders/[id] - Get a specific purchase order
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return poHandler.get(params.id, {
    include: {
      supplier: true,
      project: true,
      creator: true,
      approver: true,
      items: {
        include: {
          material: true,
          goods_receipt_items: true
        }
      },
      approvals: {
        include: {
          approver: true
        },
        orderBy: {
          created_at: 'desc'
        }
      },
      goods_receipts: {
        include: {
          receiver: true,
          items: {
            include: {
              material: true
            }
          }
        }
      }
    }
  })
}

// PUT /api/purchase-orders/[id] - Update a purchase order
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return poHandler.update(params.id, body, purchaseOrderSchema.update, {
    include: {
      supplier: true,
      project: true,
      creator: true,
      approver: true,
      items: {
        include: {
          material: true
        }
      }
    }
  })
}

// DELETE /api/purchase-orders/[id] - Delete a purchase order
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return poHandler.delete(params.id)
}