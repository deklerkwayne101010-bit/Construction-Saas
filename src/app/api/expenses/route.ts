import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { expenseSchema } from '@/lib/validation'

// Create API handler for expenses
const expenseHandler = new ApiHandler('expense', {
  list: ['manage_expenses'],
  create: ['manage_expenses'],
  read: ['manage_expenses'],
  update: ['manage_expenses'],
  delete: ['manage_expenses']
})

// GET /api/expenses - List expenses with pagination and filtering
export async function GET(req: NextRequest) {
  return expenseHandler.list(req, {
    filters: ['project_id', 'user_id', 'category', 'status', 'date'],
    include: {
      project: true,
      user: true,
      approver: true
    }
  })
}

// POST /api/expenses - Create a new expense
export async function POST(req: NextRequest) {
  const body = await req.json()
  return expenseHandler.create(body, expenseSchema.create, {
    include: {
      project: true,
      user: true
    }
  })
}