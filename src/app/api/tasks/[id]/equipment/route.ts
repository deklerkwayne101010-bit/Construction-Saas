import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { taskEquipmentSchema } from '@/lib/validation'

// POST /api/tasks/[id]/equipment - Assign equipment to task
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

    // Validate the equipment assignment data
    const validatedData = taskEquipmentSchema.create.parse(body)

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

    // Check if equipment exists and belongs to company
    const equipment = await prisma.equipment.findFirst({
      where: {
        id: validatedData.equipment_id,
        company_id: parseInt(companyId)
      }
    })

    if (!equipment) {
      return Response.json({ error: 'Equipment not found' }, { status: 404 })
    }

    // Check if equipment is available
    if (equipment.status !== 'AVAILABLE') {
      return Response.json({
        error: 'Equipment is not available',
        status: equipment.status
      }, { status: 409 })
    }

    // Create the equipment assignment
    const assignment = await prisma.taskEquipment.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        task_id: taskId
      },
      include: {
        equipment: {
          select: {
            id: true,
            name: true,
            equipment_type: true,
            status: true,
            serial_number: true
          }
        },
        assigner: { select: { id: true, name: true } }
      }
    })

    return Response.json({ data: assignment }, { status: 201 })
  } catch (error) {
    console.error('Error assigning equipment to task:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET /api/tasks/[id]/equipment - Get equipment assignments for task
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

    const assignments = await prisma.taskEquipment.findMany({
      where: {
        task_id: taskId,
        company_id: parseInt(companyId)
      },
      include: {
        equipment: {
          select: {
            id: true,
            name: true,
            equipment_type: true,
            status: true,
            serial_number: true,
            operating_cost_per_hour: true
          }
        },
        assigner: { select: { id: true, name: true } }
      },
      orderBy: { assigned_at: 'desc' }
    })

    return Response.json({ data: assignments })
  } catch (error) {
    console.error('Error fetching task equipment assignments:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/tasks/[id]/equipment/[assignmentId] - Remove equipment assignment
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

    const assignment = await prisma.taskEquipment.deleteMany({
      where: {
        id: assignmentId,
        task_id: taskId,
        company_id: parseInt(companyId)
      }
    })

    if (assignment.count === 0) {
      return Response.json({ error: 'Equipment assignment not found' }, { status: 404 })
    }

    return Response.json({ message: 'Equipment assignment removed successfully' })
  } catch (error) {
    console.error('Error removing equipment assignment:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}