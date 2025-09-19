import sharp from 'sharp'
import { parse } from 'exifr'
import { getOptimalImageSettings, getDeviceInfo } from './mobile-utils'

export interface PhotoProcessingOptions {
  maxWidth?: number
  maxHeight?: number
  quality?: number
  format?: 'jpeg' | 'png' | 'webp'
}

export interface ProcessedPhoto {
  buffer: Buffer
  metadata: {
    width: number
    height: number
    format: string
    size: number
  }
  exif?: any
}

export interface GPSData {
  latitude?: number
  longitude?: number
  accuracy?: number
}

/**
 * Process and compress an image file
 */
export async function processPhoto(
  file: File,
  options: PhotoProcessingOptions = {}
): Promise<ProcessedPhoto> {
  // Use mobile-optimized settings if no options provided
  const mobileSettings = typeof window !== 'undefined' ? getOptimalImageSettings() : {
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.8
  }

  const {
    maxWidth = mobileSettings.maxWidth,
    maxHeight = mobileSettings.maxHeight,
    quality = mobileSettings.quality * 100, // Convert to percentage
    format = 'jpeg'
  } = options

  // Convert File to Buffer
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // Extract EXIF data before processing
  let exifData: any = null
  try {
    exifData = await parse(buffer, {
      gps: true,
      interop: true,
      mergeOutput: false
    })
  } catch (error) {
    console.warn('Failed to extract EXIF data:', error)
  }

  // Process image with Sharp
  let sharpInstance = sharp(buffer)

  // Resize if needed
  const metadata = await sharpInstance.metadata()
  if (metadata.width! > maxWidth || metadata.height! > maxHeight) {
    sharpInstance = sharpInstance.resize(maxWidth, maxHeight, {
      fit: 'inside',
      withoutEnlargement: true
    })
  }

  // Convert format and compress
  switch (format) {
    case 'jpeg':
      sharpInstance = sharpInstance.jpeg({ quality })
      break
    case 'png':
      sharpInstance = sharpInstance.png({ quality })
      break
    case 'webp':
      sharpInstance = sharpInstance.webp({ quality })
      break
  }

  const processedBuffer = await sharpInstance.toBuffer()
  const processedMetadata = await sharp(processedBuffer).metadata()

  return {
    buffer: processedBuffer,
    metadata: {
      width: processedMetadata.width!,
      height: processedMetadata.height!,
      format: processedMetadata.format!,
      size: processedBuffer.length
    },
    exif: exifData
  }
}

/**
 * Extract GPS data from EXIF
 */
export function extractGPSFromEXIF(exifData: any): GPSData | null {
  if (!exifData || !exifData.gps) return null

  try {
    const { latitude, longitude } = exifData.gps

    if (latitude === undefined || longitude === undefined) return null

    return {
      latitude,
      longitude,
      accuracy: exifData.gps.GPSHPositioningError ? parseFloat(exifData.gps.GPSHPositioningError) : undefined
    }
  } catch (error) {
    console.warn('Failed to extract GPS data:', error)
    return null
  }
}

/**
 * Convert GPS coordinate from EXIF format to decimal degrees
 */
function convertGPSCoordinate(coordinate: number[], ref: string): number {
  const [degrees, minutes, seconds] = coordinate
  let decimal = degrees + minutes / 60 + seconds / 3600

  // Apply sign based on reference
  if (ref === 'S' || ref === 'W') {
    decimal = -decimal
  }

  return decimal
}

/**
 * Generate a unique filename for photo upload
 */
export function generatePhotoFilename(originalName: string, inspectionId: number): string {
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 8)
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg'

  return `${inspectionId}/${timestamp}-${random}.${extension}`
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // Check file size (max 10MB)
  const maxSize = 10 * 1024 * 1024
  if (file.size > maxSize) {
    return { valid: false, error: 'File size exceeds 10MB limit' }
  }

  // Check file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed' }
  }

  return { valid: true }
}