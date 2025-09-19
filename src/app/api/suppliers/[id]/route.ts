import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { supplierSchema } from '@/lib/validation'

// Create API handler for individual suppliers
const supplierHandler = new ApiHandler('supplier', {
  list: ['manage_suppliers'],
  create: ['manage_suppliers'],
  read: ['manage_suppliers'],
  update: ['manage_suppliers'],
  delete: ['manage_suppliers']
})

// GET /api/suppliers/[id] - Get a specific supplier
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return supplierHandler.get(params.id, {
    include: {
      materials: true,
      material_suppliers: {
        include: {
          material: true
        }
      },
      purchase_orders: {
        include: {
          items: true
        }
      },
      supplier_performance_metrics: {
        orderBy: {
          metric_date: 'desc'
        }
      }
    }
  })
}

// PUT /api/suppliers/[id] - Update a supplier
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return supplierHandler.update(params.id, body, supplierSchema.update, {
    include: {
      materials: true,
      material_suppliers: {
        include: {
          material: true
        }
      }
    }
  })
}

// DELETE /api/suppliers/[id] - Delete a supplier
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return supplierHandler.delete(params.id)
}