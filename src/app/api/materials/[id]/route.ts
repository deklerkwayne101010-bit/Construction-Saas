import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { materialSchema } from '@/lib/validation'

// Create API handler for individual materials
const materialHandler = new ApiHandler('material', {
  list: ['manage_materials'],
  create: ['manage_materials'],
  read: ['manage_materials'],
  update: ['manage_materials'],
  delete: ['manage_materials']
})

// GET /api/materials/[id] - Get a specific material
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return materialHandler.get(params.id, {
    include: {
      supplier: true,
      material_suppliers: {
        include: {
          supplier: true
        }
      },
      po_items: {
        include: {
          purchase_order: true
        }
      },
      inventory_transactions: true
    }
  })
}

// PUT /api/materials/[id] - Update a material
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return materialHandler.update(params.id, body, materialSchema.update, {
    include: {
      supplier: true,
      material_suppliers: {
        include: {
          supplier: true
        }
      }
    }
  })
}

// DELETE /api/materials/[id] - Delete a material
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return materialHandler.delete(params.id)
}