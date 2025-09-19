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

// GET /api/tasks/[id] - Get a single tasks
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return tasksHandler.get(params.id)
}

// PUT /api/tasks/[id] - Update a tasks
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return tasksHandler.update(params.id, body, taskSchema.update)
}

// DELETE /api/tasks/[id] - Delete a tasks
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return tasksHandler.delete(params.id)
}