import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { supplierSchema } from '@/lib/validation'

// Create API handler for suppliers
const supplierHandler = new ApiHandler('supplier', {
  list: ['manage_suppliers'],
  create: ['manage_suppliers'],
  read: ['manage_suppliers'],
  update: ['manage_suppliers'],
  delete: ['manage_suppliers']
})

// GET /api/suppliers - List suppliers with pagination and filtering
export async function GET(req: NextRequest) {
  return supplierHandler.list(req, {
    filters: ['name', 'is_active', 'payment_terms'],
    include: {
      materials: true,
      material_suppliers: {
        include: {
          material: true
        }
      },
      supplier_performance_metrics: {
        orderBy: {
          metric_date: 'desc'
        },
        take: 1
      }
    }
  })
}

// POST /api/suppliers - Create a new supplier
export async function POST(req: NextRequest) {
  const body = await req.json()
  return supplierHandler.create(body, supplierSchema.create, {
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