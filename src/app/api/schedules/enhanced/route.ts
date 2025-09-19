import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { scheduleSchema } from '@/lib/validation'
import { prisma } from '@/lib/prisma'
import { checkScheduleConflicts } from '@/lib/schedule-utils'

// Enhanced API handler for schedules with advanced features
const enhancedSchedulesHandler = new ApiHandler('schedules', {
  list: ["manage_schedules"],
  create: ["manage_schedules"],
  read: ["manage_schedules"],
  update: ["manage_schedules"],
  delete: ["manage_schedules"]
})

// GET /api/schedules/enhanced - List schedules with conflict detection and crew assignments
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const schedules = await prisma.schedule.findMany({
      where: {
        company_id: parseInt(companyId),
        ...(searchParams.get('project_id') && { project_id: parseInt(searchParams.get('project_id')!) }),
        ...(searchParams.get('status') && { status: searchParams.get('status')! })
      },
      include: {
        project: {
          select: { id: true, name: true, client: { select: { id: true, name: true } } }
        },
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, role: true } },
            task_assignments: {
              where: { is_active: true },
              include: { user: { select: { id: true, name: true, role: true } } }
            },
            task_equipment: {
              include: { equipment: { select: { id: true, name: true, equipment_type: true } } }
            },
            timesheets: {
              select: { hours: true, date: true }
            }
          }
        },
        calendar_events: true,
        _count: {
          select: { tasks: true }
        }
      },
      orderBy: { created_at: 'desc' }
    })

    // Check for conflicts in each schedule
    const schedulesWithConflicts = await Promise.all(
      schedules.map(async (schedule) => {
        const conflicts = await checkScheduleConflicts(schedule.id)
        return {
          ...schedule,
          conflicts: conflicts.length > 0 ? conflicts : null
        }
      })
    )

    return Response.json({ data: schedulesWithConflicts })
  } catch (error) {
    console.error('Error fetching enhanced schedules:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/schedules/enhanced - Create schedule with conflict checking
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    // Validate the schedule data
    const validatedData = scheduleSchema.create.parse(body)

    // Check for conflicts before creating
    const conflicts = await checkScheduleConflicts(null, {
      project_id: validatedData.project_id,
      start_date: validatedData.start_date,
      end_date: validatedData.end_date
    })

    if (conflicts.length > 0) {
      return Response.json({
        error: 'Schedule conflicts detected',
        conflicts
      }, { status: 409 })
    }

    // Create the schedule
    const schedule = await prisma.schedule.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        working_days: validatedData.working_days || ["monday","tuesday","wednesday","thursday","friday"],
        auto_conflict_check: validatedData.auto_conflict_check ?? true
      },
      include: {
        project: {
          select: { id: true, name: true, client: { select: { id: true, name: true } } }
        }
      }
    })

    return Response.json({ data: schedule }, { status: 201 })
  } catch (error) {
    console.error('Error creating enhanced schedule:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}