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

// GET /api/sites/[id] - Get a single sites
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return sitesHandler.get(params.id)
}

// PUT /api/sites/[id] - Update a sites
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return sitesHandler.update(params.id, body, siteSchema.update)
}

// DELETE /api/sites/[id] - Delete a sites
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return sitesHandler.delete(params.id)
}