import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionFindingSchema } from '@/lib/validation'

// Create API handler for inspection findings
const findingHandler = new ApiHandler('inspectionFinding', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections/[id]/findings/[findingId] - Get a single finding
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string; findingId: string } }
) {
  return findingHandler.get(params.findingId, {
    include: {
      photos: true,
      inspection: true
    }
  })
}

// PUT /api/inspections/[id]/findings/[findingId] - Update a finding
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string; findingId: string } }
) {
  const body = await req.json()
  return findingHandler.update(params.findingId, body, inspectionFindingSchema.update)
}

// DELETE /api/inspections/[id]/findings/[findingId] - Delete a finding
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; findingId: string } }
) {
  return findingHandler.delete(params.findingId)
}