import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { calendarEventSchema } from '@/lib/validation'

// GET /api/calendar/events - Get calendar events with filtering
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')
    const scheduleId = searchParams.get('schedule_id')
    const userId = searchParams.get('user_id')

    const events = await prisma.calendarEvent.findMany({
      where: {
        company_id: parseInt(companyId),
        ...(startDate && endDate && {
          OR: [
            {
              start_date: { gte: new Date(startDate), lte: new Date(endDate) }
            },
            {
              end_date: { gte: new Date(startDate), lte: new Date(endDate) }
            }
          ]
        }),
        ...(scheduleId && { schedule_id: parseInt(scheduleId) }),
        ...(userId && { attendees: { has: parseInt(userId) } })
      },
      include: {
        schedule: {
          select: { id: true, name: true, project: { select: { id: true, name: true } } }
        }
      },
      orderBy: { start_date: 'asc' }
    })

    return Response.json({ data: events })
  } catch (error) {
    console.error('Error fetching calendar events:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/calendar/events - Create calendar event
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const validatedData = calendarEventSchema.create.parse(body)

    // Check for scheduling conflicts
    const conflictingEvents = await prisma.calendarEvent.findMany({
      where: {
        company_id: parseInt(companyId),
        OR: [
          {
            start_date: { lte: validatedData.end_date },
            end_date: { gte: validatedData.start_date }
          }
        ],
        ...(validatedData.attendees && validatedData.attendees.length > 0 && {
          attendees: { hasSome: validatedData.attendees }
        })
      }
    })

    const event = await prisma.calendarEvent.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId)
      },
      include: {
        schedule: {
          select: { id: true, name: true, project: { select: { id: true, name: true } } }
        }
      }
    })

    return Response.json({
      data: event,
      warnings: conflictingEvents.length > 0 ? ['Potential scheduling conflicts detected'] : null
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating calendar event:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}