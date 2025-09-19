import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { budgetSchema } from '@/lib/validation'

// Create API handler for budgets
const budgetHandler = new ApiHandler('budget', {
  list: ['manage_budgets'],
  create: ['manage_budgets'],
  read: ['manage_budgets'],
  update: ['manage_budgets'],
  delete: ['manage_budgets']
})

// GET /api/budgets - List budgets with pagination and filtering
export async function GET(req: NextRequest) {
  return budgetHandler.list(req, {
    filters: ['project_id', 'category', 'status', 'start_date', 'end_date'],
    include: {
      project: true,
      creator: true,
      budget_items: true,
      cost_variances: true
    }
  })
}

// POST /api/budgets - Create a new budget
export async function POST(req: NextRequest) {
  const body = await req.json()
  return budgetHandler.create(body, budgetSchema.create, {
    include: {
      project: true,
      creator: true,
      budget_items: true
    }
  })
}