/**
 * GPS utility functions for construction inspections
 */

export interface GPSCoordinates {
  latitude: number
  longitude: number
  accuracy?: number
  timestamp?: Date
}

export interface DistanceResult {
  distance: number // in meters
  bearing: number // in degrees
}

/**
 * Calculate distance between two GPS coordinates using Haversine formula
 */
export function calculateDistance(coord1: GPSCoordinates, coord2: GPSCoordinates): DistanceResult {
  const R = 6371000 // Earth's radius in meters

  const lat1Rad = toRadians(coord1.latitude)
  const lat2Rad = toRadians(coord2.latitude)
  const deltaLatRad = toRadians(coord2.latitude - coord1.latitude)
  const deltaLngRad = toRadians(coord2.longitude - coord1.longitude)

  const a = Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
    Math.sin(deltaLngRad / 2) * Math.sin(deltaLngRad / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  const distance = R * c
  const bearing = calculateBearing(coord1, coord2)

  return { distance, bearing }
}

/**
 * Calculate bearing between two GPS coordinates
 */
export function calculateBearing(coord1: GPSCoordinates, coord2: GPSCoordinates): number {
  const lat1Rad = toRadians(coord1.latitude)
  const lat2Rad = toRadians(coord2.latitude)
  const deltaLngRad = toRadians(coord2.longitude - coord1.longitude)

  const y = Math.sin(deltaLngRad) * Math.cos(lat2Rad)
  const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(deltaLngRad)

  const bearingRad = Math.atan2(y, x)
  const bearing = toDegrees(bearingRad)

  // Normalize to 0-360 degrees
  return (bearing + 360) % 360
}

/**
 * Check if coordinates are within a specified radius
 */
export function isWithinRadius(
  center: GPSCoordinates,
  point: GPSCoordinates,
  radiusMeters: number
): boolean {
  const result = calculateDistance(center, point)
  return result.distance <= radiusMeters
}

/**
 * Format GPS coordinates for display
 */
export function formatGPSCoordinates(coord: GPSCoordinates): string {
  const latDir = coord.latitude >= 0 ? 'N' : 'S'
  const lngDir = coord.longitude >= 0 ? 'E' : 'W'

  const lat = Math.abs(coord.latitude)
  const lng = Math.abs(coord.longitude)

  return `${lat.toFixed(6)}°${latDir}, ${lng.toFixed(6)}°${lngDir}`
}

/**
 * Validate GPS coordinates
 */
export function isValidGPSCoordinates(coord: GPSCoordinates): boolean {
  return (
    coord.latitude >= -90 && coord.latitude <= 90 &&
    coord.longitude >= -180 && coord.longitude <= 180
  )
}

/**
 * Get GPS accuracy level description
 */
export function getAccuracyLevel(accuracy?: number): string {
  if (!accuracy) return 'Unknown'

  if (accuracy <= 5) return 'Excellent'
  if (accuracy <= 10) return 'Very Good'
  if (accuracy <= 20) return 'Good'
  if (accuracy <= 50) return 'Fair'
  return 'Poor'
}

/**
 * Calculate area of a polygon defined by GPS coordinates
 */
export function calculatePolygonArea(coordinates: GPSCoordinates[]): number {
  if (coordinates.length < 3) return 0

  let area = 0
  const n = coordinates.length

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    area += coordinates[i].longitude * coordinates[j].latitude
    area -= coordinates[j].longitude * coordinates[i].latitude
  }

  area = Math.abs(area) * 111319.5 * 111319.5 * Math.cos(toRadians(coordinates[0].latitude)) / 2
  return Math.abs(area) // Area in square meters
}

/**
 * Helper function to convert degrees to radians
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180)
}

/**
 * Helper function to convert radians to degrees
 */
function toDegrees(radians: number): number {
  return radians * (180 / Math.PI)
}

/**
 * Get compass direction from bearing
 */
export function getCompassDirection(bearing: number): string {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
  const index = Math.round(bearing / 22.5) % 16
  return directions[index]
}

/**
 * Reverse geocode coordinates (placeholder - would integrate with a geocoding service)
 */
export async function reverseGeocode(coord: GPSCoordinates): Promise<string> {
  // This is a placeholder. In production, you would integrate with:
  // - Google Maps Geocoding API
  // - OpenStreetMap Nominatim
  // - Mapbox Geocoding API

  return `Location at ${formatGPSCoordinates(coord)}`
}

/**
 * Calculate bounding box for a set of coordinates
 */
export function calculateBoundingBox(coordinates: GPSCoordinates[]): {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
} {
  if (coordinates.length === 0) {
    return { minLat: 0, maxLat: 0, minLng: 0, maxLng: 0 }
  }

  let minLat = coordinates[0].latitude
  let maxLat = coordinates[0].latitude
  let minLng = coordinates[0].longitude
  let maxLng = coordinates[0].longitude

  for (const coord of coordinates) {
    minLat = Math.min(minLat, coord.latitude)
    maxLat = Math.max(maxLat, coord.latitude)
    minLng = Math.min(minLng, coord.longitude)
    maxLng = Math.max(maxLng, coord.longitude)
  }

  return { minLat, maxLat, minLng, maxLng }
}