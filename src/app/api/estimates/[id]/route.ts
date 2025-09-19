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

// GET /api/estimates/[id] - Get a single estimates
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return estimatesHandler.get(params.id, {
    include: {
      client: true,
      project: true,
      line_items: {
        orderBy: { created_at: 'asc' }
      },
      approvals: {
        include: {
          approver: {
            select: { id: true, name: true, email: true }
          }
        }
      }
    }
  })
}

// PUT /api/estimates/[id] - Update a estimates
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return estimatesHandler.update(params.id, body, estimateSchema.update)
}

// DELETE /api/estimates/[id] - Delete a estimates
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return estimatesHandler.delete(params.id)
}