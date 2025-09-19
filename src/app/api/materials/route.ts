import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { materialSchema } from '@/lib/validation'

// Create API handler for materials
const materialHandler = new ApiHandler('material', {
  list: ['manage_materials'],
  create: ['manage_materials'],
  read: ['manage_materials'],
  update: ['manage_materials'],
  delete: ['manage_materials']
})

// GET /api/materials - List materials with pagination and filtering
export async function GET(req: NextRequest) {
  return materialHandler.list(req, {
    filters: ['name', 'category', 'supplier_id', 'is_active'],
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

// POST /api/materials - Create a new material
export async function POST(req: NextRequest) {
  const body = await req.json()
  return materialHandler.create(body, materialSchema.create, {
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