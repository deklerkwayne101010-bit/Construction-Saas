import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { calendarExportSchema } from '@/lib/validation'

// POST /api/calendar/export - Create calendar export
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const companyId = req.headers.get('x-company-id')
    const userId = req.headers.get('x-user-id')

    if (!companyId || !userId) {
      return Response.json({ error: 'Company ID and User ID required' }, { status: 400 })
    }

    const validatedData = calendarExportSchema.create.parse(body)

    // Generate a unique URL for the export
    const exportId = `export_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const exportUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/calendar/export/${exportId}`

    const exportRecord = await prisma.calendarExport.create({
      data: {
        ...validatedData,
        company_id: parseInt(companyId),
        user_id: parseInt(userId),
        url: exportUrl
      }
    })

    return Response.json({
      data: exportRecord,
      message: 'Calendar export created successfully'
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating calendar export:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET /api/calendar/export - List user's calendar exports
export async function GET(req: NextRequest) {
  try {
    const userId = req.headers.get('x-user-id')

    if (!userId) {
      return Response.json({ error: 'User ID required' }, { status: 400 })
    }

    const exports = await prisma.calendarExport.findMany({
      where: {
        user_id: parseInt(userId),
        OR: [
          { expires_at: null },
          { expires_at: { gt: new Date() } }
        ]
      },
      include: {
        schedule: { select: { id: true, name: true } }
      },
      orderBy: { created_at: 'desc' }
    })

    return Response.json({ data: exports })
  } catch (error) {
    console.error('Error fetching calendar exports:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}