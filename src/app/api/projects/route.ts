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

// GET /api/projects - List projects with pagination and filtering
export async function GET(req: NextRequest) {
  return projectsHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/projects - Create a new projects
export async function POST(req: NextRequest) {
  const body = await req.json()
  return projectsHandler.create(body, projectSchema.create)
}