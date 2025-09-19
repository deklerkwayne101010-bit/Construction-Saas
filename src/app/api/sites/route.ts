import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { siteSchema } from '@/lib/validation'

// Create API handler for sites
const sitesHandler = new ApiHandler('sites', {
  list: ["manage_sites"],
  create: ["manage_sites"],
  read: ["manage_sites"],
  update: ["manage_sites"],
  delete: ["manage_sites"]
})

// GET /api/sites - List sites with pagination and filtering
export async function GET(req: NextRequest) {
  return sitesHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/sites - Create a new sites
export async function POST(req: NextRequest) {
  const body = await req.json()
  return sitesHandler.create(body, siteSchema.create)
}