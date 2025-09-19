import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { timesheetSchema } from '@/lib/validation'

// GET /api/timesheets/enhanced - Get timesheets with task progress
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const timesheets = await prisma.timesheet.findMany({
      where: {
        company_id: parseInt(companyId),
        ...(searchParams.get('task_id') && { task_id: parseInt(searchParams.get('task_id')!) }),
        ...(searchParams.get('user_id') && { user_id: parseInt(searchParams.get('user_id')!) }),
        ...(searchParams.get('date_from') && {
          date: { gte: new Date(searchParams.get('date_from')!) }
        }),
        ...(searchParams.get('date_to') && {
          date: { lte: new Date(searchParams.get('date_to')!) }
        })
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
        task: {
          select: {
            id: true,
            name: true,
            estimated_hours: true,
            actual_hours: true,
            progress: true,
            status: true,
            schedule: {
              select: {
                id: true,
                name: true,
                project: { select: { id: true, name: true } }
              }
            }
          }
        }
      },
      orderBy: [
        { date: 'desc' },
        { created_at: 'desc' }
      ]
    })

    // Calculate weekly/monthly totals
    const weeklyTotals = timesheets.reduce((acc, ts) => {
      const weekKey = getWeekKey(ts.date)
      acc[weekKey] = (acc[weekKey] || 0) + ts.hours
      return acc
    }, {} as Record<string, number>)

    const monthlyTotals = timesheets.reduce((acc, ts) => {
      const monthKey = getMonthKey(ts.date)
      acc[monthKey] = (acc[monthKey] || 0) + ts.hours
      return acc
    }, {} as Record<string, number>)

    return Response.json({
      data: timesheets,
      summary: {
        totalHours: timesheets.reduce((sum, ts) => sum + ts.hours, 0),
        weeklyTotals,
        monthlyTotals,
        timesheetCount: timesheets.length
      }
    })
  } catch (error) {
    console.error('Error fetching enhanced timesheets:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/timesheets/enhanced - Create timesheet with progress update
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const validatedData = timesheetSchema.create.parse(body)

    // Check if task exists and belongs to company
    const task = await prisma.task.findFirst({
      where: {
        id: validatedData.task_id,
        company_id: parseInt(companyId)
      },
      include: {
        timesheets: { select: { hours: true } }
      }
    })

    if (!task) {
      return Response.json({ error: 'Task not found' }, { status: 404 })
    }

    // Check if user exists and belongs to company
    const user = await prisma.user.findFirst({
      where: {
        id: validatedData.date ? 0 : parseInt(companyId), // This needs to be fixed - user_id should come from request
        company_id: parseInt(companyId)
      }
    })

    // For now, we'll assume the user_id comes from the request headers
    const userId = req.headers.get('x-user-id')
    if (!userId) {
      return Response.json({ error: 'User ID required' }, { status: 400 })
    }

    // Create timesheet
    const timesheet = await prisma.timesheet.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        user_id: parseInt(userId)
      },
      include: {
        user: { select: { id: true, name: true } },
        task: { select: { id: true, name: true } }
      }
    })

    // Update task progress
    const totalHours = task.timesheets.reduce((sum, ts) => sum + ts.hours, 0) + validatedData.hours
    const progress = task.estimated_hours && task.estimated_hours > 0
      ? Math.min((totalHours / task.estimated_hours) * 100, 100)
      : task.status === 'COMPLETED' ? 100 : 0

    await prisma.task.update({
      where: { id: validatedData.task_id },
      data: {
        actual_hours: totalHours,
        progress: Math.round(progress),
        status: progress >= 100 ? 'COMPLETED' : task.status
      }
    })

    return Response.json({
      data: timesheet,
      message: 'Timesheet created and task progress updated'
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating enhanced timesheet:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function getWeekKey(date: Date): string {
  const year = date.getFullYear()
  const weekNum = Math.ceil((date.getDate() - date.getDay() + 1) / 7)
  return `${year}-W${weekNum.toString().padStart(2, '0')}`
}

function getMonthKey(date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${year}-${month}`
}