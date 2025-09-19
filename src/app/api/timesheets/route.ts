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

// GET /api/timesheets - List timesheets with pagination and filtering
export async function GET(req: NextRequest) {
  return timesheetsHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/timesheets - Create a new timesheets
export async function POST(req: NextRequest) {
  const body = await req.json()
  return timesheetsHandler.create(body, timesheetSchema.create)
}