import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { userSchema } from '@/lib/validation'
import bcrypt from 'bcryptjs'

// Create API handler for users
const userHandler = new ApiHandler('user', {
  list: ['manage_users'],
  create: ['manage_users'],
  read: ['manage_users'],
  update: ['manage_users'],
  delete: ['manage_users']
})

// GET /api/users/[id] - Get a single user
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return userHandler.get(params.id, {
    include: {
      company: true
    }
  })
}

// PUT /api/users/[id] - Update a user
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json()

  // Hash password if provided
  if (body.password) {
    body.password = await bcrypt.hash(body.password, 12)
  }

  return userHandler.update(params.id, body, userSchema.update, {
    include: {
      company: true
    }
  })
}

// DELETE /api/users/[id] - Delete a user
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  return userHandler.delete(params.id)
}