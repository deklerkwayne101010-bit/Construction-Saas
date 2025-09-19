import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { clientSchema } from '@/lib/validation'

// Create API handler for clients
const clientsHandler = new ApiHandler('clients', {
  list: ["manage_clients"],
  create: ["manage_clients"],
  read: ["manage_clients"],
  update: ["manage_clients"],
  delete: ["manage_clients"]
})

// GET /api/clients/[id] - Get a single clients
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return clientsHandler.get(params.id)
}

// PUT /api/clients/[id] - Update a clients
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()
  return clientsHandler.update(params.id, body, clientSchema.update)
}

// DELETE /api/clients/[id] - Delete a clients
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return clientsHandler.delete(params.id)
}