import { NextRequest } from 'next/server'
import { getCrewAvailability, getEquipmentAvailability } from '@/lib/schedule-utils'

// GET /api/availability - Get crew and equipment availability
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = req.headers.get('x-company-id')

    if (!companyId) {
      return Response.json({ error: 'Company ID required' }, { status: 400 })
    }

    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')
    const type = searchParams.get('type') // 'crew' or 'equipment'

    if (!startDate || !endDate) {
      return Response.json({ error: 'start_date and end_date are required' }, { status: 400 })
    }

    const start = new Date(startDate)
    const end = new Date(endDate)

    let result: any = {}

    if (!type || type === 'crew') {
      result.crew = await getCrewAvailability(parseInt(companyId), start, end)
    }

    if (!type || type === 'equipment') {
      result.equipment = await getEquipmentAvailability(parseInt(companyId), start, end)
    }

    return Response.json({ data: result })
  } catch (error) {
    console.error('Error fetching availability:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}