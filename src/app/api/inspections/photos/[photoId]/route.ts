import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionPhotoSchema } from '@/lib/validation'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Create API handler for inspection photos
const photoHandler = new ApiHandler('inspectionPhoto', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections/photos/[photoId] - Get a single photo
export async function GET(
  req: NextRequest,
  { params }: { params: { photoId: string } }
) {
  return photoHandler.get(params.photoId, {
    include: {
      inspection: true,
      finding: true
    }
  })
}

// PUT /api/inspections/photos/[photoId] - Update a photo
export async function PUT(
  req: NextRequest,
  { params }: { params: { photoId: string } }
) {
  const body = await req.json()
  return photoHandler.update(params.photoId, body, inspectionPhotoSchema.update)
}

// DELETE /api/inspections/photos/[photoId] - Delete a photo
export async function DELETE(
  req: NextRequest,
  { params }: { params: { photoId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // First get the photo to get the filename for storage deletion
    const photo = await prisma.inspectionPhoto.findFirst({
      where: {
        id: parseInt(params.photoId),
        company_id: session.user.company_id
      }
    })

    if (!photo) {
      return Response.json({ error: 'Photo not found' }, { status: 404 })
    }

    // Delete from storage
    const filePath = `${photo.inspection_id}/${photo.filename}`
    await supabase.storage
      .from('inspections')
      .remove([filePath])

    // Delete from database
    return photoHandler.delete(params.photoId)
  } catch (error) {
    console.error('Photo deletion error:', error)
    return Response.json({ error: 'Failed to delete photo' }, { status: 500 })
  }
}