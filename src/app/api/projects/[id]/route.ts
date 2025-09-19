import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { projectSchema } from '@/lib/validation'

// Create API handler for projects
const projectsHandler = new ApiHandler('projects', {
  list: ["manage_projects"],
  create: ["manage_projects"],
  read: ["manage_projects"],
  update: ["manage_projects"],
  delete: ["manage_projects"]
})

// GET /api/projects/[id] - Get a single projects
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return projectsHandler.get(params.id)
}

// PUT /api/projects/[id] - Update a projects
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return projectsHandler.update(params.id, body, projectSchema.update)
}

// DELETE /api/projects/[id] - Delete a projects
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return projectsHandler.delete(params.id)
}