import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { scheduleSchema } from '@/lib/validation'

// Create API handler for schedules
const schedulesHandler = new ApiHandler('schedules', {
  list: ["manage_schedules"],
  create: ["manage_schedules"],
  read: ["manage_schedules"],
  update: ["manage_schedules"],
  delete: ["manage_schedules"]
})

// GET /api/schedules/[id] - Get a single schedules
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return schedulesHandler.get(params.id)
}

// PUT /api/schedules/[id] - Update a schedules
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return schedulesHandler.update(params.id, body, scheduleSchema.update)
}

// DELETE /api/schedules/[id] - Delete a schedules
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return schedulesHandler.delete(params.id)
}