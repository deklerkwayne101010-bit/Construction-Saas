import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { taskSchema } from '@/lib/validation'

// Create API handler for tasks
const tasksHandler = new ApiHandler('tasks', {
  list: ["manage_tasks"],
  create: ["manage_tasks"],
  read: ["manage_tasks"],
  update: ["manage_tasks"],
  delete: ["manage_tasks"]
})

// GET /api/tasks - List tasks with pagination and filtering
export async function GET(req: NextRequest) {
  return tasksHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/tasks - Create a new tasks
export async function POST(req: NextRequest) {
  const body = await req.json()
  return tasksHandler.create(body, taskSchema.create)
}