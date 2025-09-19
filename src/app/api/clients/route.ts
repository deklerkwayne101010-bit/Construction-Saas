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

// GET /api/clients - List clients with pagination and filtering
export async function GET(req: NextRequest) {
  return clientsHandler.list(req, {
    filters: ['name', 'status']
  })
}

// POST /api/clients - Create a new clients
export async function POST(req: NextRequest) {
  const body = await req.json()
  return clientsHandler.create(body, clientSchema.create)
}