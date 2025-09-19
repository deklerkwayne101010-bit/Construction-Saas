import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { taskSchema, taskAssignmentSchema, taskEquipmentSchema } from '@/lib/validation'
import { prisma } from '@/lib/prisma'
import { checkScheduleConflicts } from '@/lib/schedule-utils'

// Enhanced API handler for tasks with advanced features
const enhancedTasksHandler = new ApiHandler('tasks', {
  list: ["manage_tasks"],
  create: ["manage_tasks"],
  read: ["manage_tasks"],
  update: ["manage_tasks"],
  delete: ["manage_tasks"]
})

// GET /api/tasks/enhanced - List tasks with crew assignments and progress tracking
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const tasks = await prisma.task.findMany({
      where: {
        company_id: parseInt(companyId),
        ...(searchParams.get('schedule_id') && { schedule_id: parseInt(searchParams.get('schedule_id')!) }),
        ...(searchParams.get('status') && { status: searchParams.get('status') as any }),
        ...(searchParams.get('assigned_to') && { assigned_to: parseInt(searchParams.get('assigned_to')!) })
      },
      include: {
        schedule: {
          select: { id: true, name: true, project: { select: { id: true, name: true } } }
        },
        assignee: { select: { id: true, name: true, role: true } },
        task_assignments: {
          where: { is_active: true },
          include: { user: { select: { id: true, name: true, role: true } } }
        },
        task_equipment: {
          include: {
            equipment: { select: { id: true, name: true, equipment_type: true, status: true } }
          }
        },
        timesheets: {
          select: { hours: true, date: true, user: { select: { name: true } } }
        },
        _count: {
          select: { timesheets: true }
        }
      },
      orderBy: [
        { priority: 'desc' },
        { start_date: 'asc' }
      ]
    })

    // Calculate progress for each task
    const tasksWithProgress = tasks.map(task => {
      const totalHours = task.timesheets.reduce((sum, ts) => sum + ts.hours, 0)
      const progress = task.estimated_hours && task.estimated_hours > 0
        ? Math.min((totalHours / task.estimated_hours) * 100, 100)
        : task.status === 'COMPLETED' ? 100 : 0

      return {
        ...task,
        actual_hours: totalHours,
        progress: Math.round(progress),
        is_overdue: task.end_date && new Date(task.end_date) < new Date() && task.status !== 'COMPLETED'
      }
    })

    return Response.json({ data: tasksWithProgress })
  } catch (error) {
    console.error('Error fetching enhanced tasks:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/tasks/enhanced - Create task with crew assignments and conflict checking
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const validatedData = taskSchema.create.parse(body)

    // Check for conflicts if the task has dates assigned
    if (validatedData.start_date && validatedData.end_date) {
      const conflicts = await checkScheduleConflicts(null, {
        project_id: (await prisma.schedule.findUnique({
          where: { id: validatedData.schedule_id },
          select: { project_id: true }
        }))!.project_id,
        start_date: validatedData.start_date,
        end_date: validatedData.end_date
      })

      if (conflicts.some(c => c.severity === 'error')) {
        return Response.json({
          error: 'Task conflicts detected',
          conflicts
        }, { status: 409 })
      }
    }

    // Create the task
    const task = await prisma.task.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        progress: 0,
        actual_hours: 0
      },
      include: {
        schedule: { select: { name: true, project: { select: { name: true } } } },
        assignee: { select: { name: true } }
      }
    })

    return Response.json({ data: task }, { status: 201 })
  } catch (error) {
    console.error('Error creating enhanced task:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/tasks/enhanced/[id]/assign-crew - Assign crew to task
export async function assignCrewToTask(taskId: number, assignments: any[], companyId: number) {
  try {
    // First, deactivate existing assignments
    await prisma.taskAssignment.updateMany({
      where: { task_id: taskId },
      data: { is_active: false }
    })

    // Create new assignments
    const newAssignments = await Promise.all(
      assignments.map(assignment =>
        prisma.taskAssignment.create({
          data: {
            company_id: companyId,
            task_id: taskId,
            user_id: assignment.user_id,
            role: assignment.role,
            hours_allocated: assignment.hours_allocated,
            assigned_by: assignment.assigned_by
          },
          include: {
            user: { select: { id: true, name: true, role: true } }
          }
        })
      )
    )

    return newAssignments
  } catch (error) {
    console.error('Error assigning crew to task:', error)
    throw error
  }
}

// PUT /api/tasks/enhanced/[id]/assign-equipment - Assign equipment to task
export async function assignEquipmentToTask(taskId: number, equipment: any[], companyId: number) {
  try {
    // Remove existing equipment assignments
    await prisma.taskEquipment.deleteMany({
      where: { task_id: taskId }
    })

    // Create new equipment assignments
    const newEquipment = await Promise.all(
      equipment.map(item =>
        prisma.taskEquipment.create({
          data: {
            company_id: companyId,
            task_id: taskId,
            equipment_id: item.equipment_id,
            quantity: item.quantity || 1,
            start_date: item.start_date,
            end_date: item.end_date,
            assigned_by: item.assigned_by,
            notes: item.notes
          },
          include: {
            equipment: { select: { id: true, name: true, equipment_type: true } }
          }
        })
      )
    )

    return newEquipment
  } catch (error) {
    console.error('Error assigning equipment to task:', error)
    throw error
  }
}