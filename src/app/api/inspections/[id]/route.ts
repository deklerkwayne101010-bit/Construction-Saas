import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionSchema } from '@/lib/validation'
import { notifyInspectionCompleted } from '@/lib/notification-service'

// Create API handler for inspections
const inspectionHandler = new ApiHandler('inspection', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections/[id] - Get a single inspection
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return inspectionHandler.get(params.id, {
    include: {
      project: true,
      inspector: true,
      findings: {
        include: {
          photos: true
        }
      },
      photos: true
    }
  })
}

// PUT /api/inspections/[id] - Update an inspection
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  const result = await inspectionHandler.update(params.id, body, inspectionSchema.update)

  // Trigger notification if inspection is marked as completed
  if (result.status === 200 && body.status === 'COMPLETED') {
    try {
      const inspectionId = parseInt(params.id)
      await notifyInspectionCompleted(inspectionId)
    } catch (error) {
      console.error('Failed to trigger inspection completion notification:', error)
    }
  }

  return result
}

// DELETE /api/inspections/[id] - Delete an inspection
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return inspectionHandler.delete(params.id)
}