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

// GET /api/users - List users with pagination and filtering
export async function GET(req: NextRequest) {
  return userHandler.list(req, {
    filters: ['name', 'email', 'role'],
    include: {
      company: true
    }
  })
}

// POST /api/users - Create a new user
export async function POST(req: NextRequest) {
  const body = await req.json()

  // Hash password before validation/creation
  if (body.password) {
    body.password = await bcrypt.hash(body.password, 12)
  }

  return userHandler.create(body, userSchema.create, {
    include: {
      company: true
    }
  })
}