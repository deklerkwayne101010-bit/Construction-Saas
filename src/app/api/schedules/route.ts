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

// GET /api/schedules - List schedules with pagination and filtering
export async function GET(req: NextRequest) {
  return schedulesHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/schedules - Create a new schedules
export async function POST(req: NextRequest) {
  const body = await req.json()
  return schedulesHandler.create(body, scheduleSchema.create)
}