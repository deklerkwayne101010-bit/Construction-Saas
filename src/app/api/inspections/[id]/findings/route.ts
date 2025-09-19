import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionFindingSchema } from '@/lib/validation'
import { notifyCriticalFinding, notifyHighFinding } from '@/lib/notification-service'

// Create API handler for inspection findings
const findingHandler = new ApiHandler('inspectionFinding', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections/[id]/findings - List findings for an inspection
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return findingHandler.list(req, {
    filters: ['inspection_id', 'severity', 'status'],
    where: { inspection_id: parseInt(params.id) },
    include: {
      photos: true
    }
  })
}

// POST /api/inspections/[id]/findings - Create a new finding
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  body.inspection_id = parseInt(params.id)

  const result = await findingHandler.create(body, inspectionFindingSchema.create)

  // Trigger notifications based on finding severity
  if (result.status === 201) {
    try {
      const inspectionId = parseInt(params.id)
      const responseClone = result.clone()
      const responseData = await responseClone.json()

      if (responseData.id) {
        if (body.severity === 'CRITICAL') {
          await notifyCriticalFinding(inspectionId, responseData.id)
        } else if (body.severity === 'HIGH') {
          await notifyHighFinding(inspectionId, responseData.id)
        }
      }
    } catch (error) {
      console.error('Failed to trigger finding notification:', error)
    }
  }

  return result
}