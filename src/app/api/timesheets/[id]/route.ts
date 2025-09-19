import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { timesheetSchema } from '@/lib/validation'

// Create API handler for timesheets
const timesheetsHandler = new ApiHandler('timesheets', {
  list: ["manage_timesheets"],
  create: ["manage_timesheets"],
  read: ["manage_timesheets"],
  update: ["manage_timesheets"],
  delete: ["manage_timesheets"]
})

// GET /api/timesheets/[id] - Get a single timesheets
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return timesheetsHandler.get(params.id)
}

// PUT /api/timesheets/[id] - Update a timesheets
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return timesheetsHandler.update(params.id, body, timesheetSchema.update)
}

// DELETE /api/timesheets/[id] - Delete a timesheets
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return timesheetsHandler.delete(params.id)
}