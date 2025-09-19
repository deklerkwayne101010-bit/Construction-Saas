import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { taskAssignmentSchema } from '@/lib/validation'

// POST /api/tasks/[id]/crew - Assign crew to task
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const taskId = parseInt(params.id)
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    // Validate the assignment data
    const validatedData = taskAssignmentSchema.create.parse(body)

    // Check if task exists and belongs to company
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        company_id: parseInt(companyId)
      }
    })

    if (!task) {
      return Response.json({ error: 'Task not found' }, { status: 404 })
    }

    // Check if user exists and belongs to company
    const user = await prisma.user.findFirst({
      where: {
        id: validatedData.user_id,
        company_id: parseInt(companyId)
      }
    })

    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // Create the assignment
    const assignment = await prisma.taskAssignment.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        task_id: taskId
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
        assigner: { select: { id: true, name: true } }
      }
    })

    return Response.json({ data: assignment }, { status: 201 })
  } catch (error) {
    console.error('Error assigning crew to task:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET /api/tasks/[id]/crew - Get crew assignments for task
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const taskId = parseInt(params.id)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const assignments = await prisma.taskAssignment.findMany({
      where: {
        task_id: taskId,
        company_id: parseInt(companyId),
        is_active: true
      },
      include: {
        user: { select: { id: true, name: true, role: true, email: true } },
        assigner: { select: { id: true, name: true } }
      },
      orderBy: { assigned_at: 'desc' }
    })

    return Response.json({ data: assignments })
  } catch (error) {
    console.error('Error fetching task crew assignments:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/tasks/[id]/crew/[assignmentId] - Remove crew assignment
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; assignmentId: string } }
) {
  try {
    const taskId = parseInt(params.id)
    const assignmentId = parseInt(params.assignmentId)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    // Soft delete by setting is_active to false
    const assignment = await prisma.taskAssignment.updateMany({
      where: {
        id: assignmentId,
        task_id: taskId,
        company_id: parseInt(companyId)
      },
      data: { is_active: false }
    })

    if (assignment.count === 0) {
      return Response.json({ error: 'Assignment not found' }, { status: 404 })
    }

    return Response.json({ message: 'Assignment removed successfully' })
  } catch (error) {
    console.error('Error removing crew assignment:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}