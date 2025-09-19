import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionSchema } from '@/lib/validation'
import { notifyInspectionScheduled } from '@/lib/notification-service'

// Create API handler for inspections
const inspectionHandler = new ApiHandler('inspection', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections - List inspections with pagination and filtering
export async function GET(req: NextRequest) {
  return inspectionHandler.list(req, {
    filters: ['project_id', 'inspector_id', 'status', 'scheduled_date'],
    include: {
      project: true,
      inspector: true,
      findings: true,
      photos: true
    }
  })
}

// POST /api/inspections - Create a new inspection
export async function POST(req: NextRequest) {
  const body = await req.json()
  const result = await inspectionHandler.create(body, inspectionSchema.create)

  // Trigger notification for scheduled inspection
  if (result.status === 201) {
    try {
      // Extract inspection ID from response (this is a simplified approach)
      // In production, you might want to modify ApiHandler to return the created object
      const responseClone = result.clone()
      const responseData = await responseClone.json()

      if (responseData.id) {
        await notifyInspectionScheduled(responseData.id)
      }
    } catch (error) {
      console.error('Failed to trigger inspection scheduled notification:', error)
    }
  }

  return result
}