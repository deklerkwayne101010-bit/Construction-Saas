import { NextRequest } from 'next/server'
import { ApiHandler } from '@/lib/api-utils'
import { inspectionPhotoSchema } from '@/lib/validation'
import { supabase } from '@/lib/supabase'
import { processPhoto, extractGPSFromEXIF, generatePhotoFilename, validateImageFile } from '@/lib/photo-processing'

// Create API handler for inspection photos
const photoHandler = new ApiHandler('inspectionPhoto', {
  list: ['manage_inspections', 'view_inspections'],
  create: ['manage_inspections'],
  read: ['manage_inspections', 'view_inspections'],
  update: ['manage_inspections'],
  delete: ['manage_inspections']
})

// GET /api/inspections/photos - List photos with filtering
export async function GET(req: NextRequest) {
  return photoHandler.list(req, {
    filters: ['inspection_id', 'finding_id'],
    include: {
      inspection: true,
      finding: true
    }
  })
}

// POST /api/inspections/photos - Upload a new photo
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File
    const inspectionId = formData.get('inspection_id') as string
    const findingId = formData.get('finding_id') as string | null

    if (!file || !inspectionId) {
      return Response.json({ error: 'File and inspection_id are required' }, { status: 400 })
    }

    // Validate image file
    const validation = validateImageFile(file)
    if (!validation.valid) {
      return Response.json({ error: validation.error }, { status: 400 })
    }

    // Process photo (compress and extract EXIF)
    const processedPhoto = await processPhoto(file, {
      maxWidth: 1920,
      maxHeight: 1080,
      quality: 80,
      format: 'jpeg'
    })

    // Extract GPS data from EXIF
    const gpsData = extractGPSFromEXIF(processedPhoto.exif)

    // Generate unique filename
    const filename = generatePhotoFilename(file.name, parseInt(inspectionId))

    // Upload processed photo to Supabase storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('inspections')
      .upload(filename, processedPhoto.buffer, {
        cacheControl: '3600',
        upsert: false,
        contentType: 'image/jpeg'
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return Response.json({ error: 'Failed to upload file' }, { status: 500 })
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('inspections')
      .getPublicUrl(filename)

    // Create photo record
    const photoData = {
      inspection_id: parseInt(inspectionId),
      finding_id: findingId ? parseInt(findingId) : null,
      filename,
      original_name: file.name,
      url: urlData.publicUrl,
      size: processedPhoto.metadata.size,
      mime_type: 'image/jpeg',
      latitude: gpsData?.latitude || null,
      longitude: gpsData?.longitude || null,
      accuracy: gpsData?.accuracy || null,
      exif_data: processedPhoto.exif || null
    }

    return photoHandler.create(photoData, inspectionPhotoSchema.create)
  } catch (error) {
    console.error('Photo upload error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}