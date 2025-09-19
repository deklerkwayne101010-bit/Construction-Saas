import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { scheduleNotificationSchema } from '@/lib/validation'

// GET /api/schedules/[id]/notifications - Get notifications for schedule
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const scheduleId = parseInt(params.id)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const notifications = await prisma.scheduleNotification.findMany({
      where: {
        schedule_id: scheduleId,
        company_id: parseInt(companyId)
      },
      include: {
        user: { select: { id: true, name: true, email: true } }
      },
      orderBy: { created_at: 'desc' }
    })

    return Response.json({ data: notifications })
  } catch (error) {
    console.error('Error fetching schedule notifications:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/schedules/[id]/notifications - Create notification setting
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const scheduleId = parseInt(params.id)
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const validatedData = scheduleNotificationSchema.create.parse(body)

    // Check if schedule exists and belongs to company
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        company_id: parseInt(companyId)
      }
    })

    if (!schedule) {
      return Response.json({ error: 'Schedule not found' }, { status: 404 })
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

    const notification = await prisma.scheduleNotification.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        schedule_id: scheduleId
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        schedule: { select: { id: true, name: true } }
      }
    })

    return Response.json({ data: notification }, { status: 201 })
  } catch (error) {
    console.error('Error creating schedule notification:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}