import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { estimateSchema } from '@/lib/validation'

// Create API handler for estimates
const estimatesHandler = new ApiHandler('estimates', {
  list: ["manage_estimates"],
  create: ["manage_estimates"],
  read: ["manage_estimates"],
  update: ["manage_estimates"],
  delete: ["manage_estimates"]
})

// GET /api/estimates - List estimates with pagination and filtering
export async function GET(req: NextRequest) {
  return estimatesHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/estimates - Create a new estimates
export async function POST(req: NextRequest) {
  const body = await req.json()
  return estimatesHandler.create(body, estimateSchema.create)
}