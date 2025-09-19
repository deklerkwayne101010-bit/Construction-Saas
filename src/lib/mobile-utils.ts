/**
 * Mobile-first utilities for construction inspection app
 */

export interface CameraOptions {
  facingMode?: 'user' | 'environment'
  width?: number
  height?: number
  quality?: number
}

export interface GeolocationOptions {
  enableHighAccuracy?: boolean
  timeout?: number
  maximumAge?: number
}

export interface DeviceInfo {
  isMobile: boolean
  isTablet: boolean
  isIOS: boolean
  isAndroid: boolean
  supportsTouch: boolean
  supportsGeolocation: boolean
  supportsCamera: boolean
  screenWidth: number
  screenHeight: number
  pixelRatio: number
}

/**
 * Get device information for mobile optimization
 */
export function getDeviceInfo(): DeviceInfo {
  const userAgent = navigator.userAgent
  const screen = window.screen

  return {
    isMobile: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent),
    isTablet: /iPad|Android(?=.*\bMobile\b)|Tablet/i.test(userAgent),
    isIOS: /iPad|iPhone|iPod/.test(userAgent),
    isAndroid: /Android/.test(userAgent),
    supportsTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    supportsGeolocation: 'geolocation' in navigator,
    supportsCamera: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    screenWidth: screen.width,
    screenHeight: screen.height,
    pixelRatio: window.devicePixelRatio || 1
  }
}

/**
 * Capture photo using device camera with mobile optimizations
 */
export async function capturePhoto(options: CameraOptions = {}): Promise<{
  blob: Blob
  dataUrl: string
  width: number
  height: number
}> {
  const {
    facingMode = 'environment',
    width = 1920,
    height = 1080,
    quality = 0.8
  } = options

  return new Promise((resolve, reject) => {
    // Create video element for camera preview
    const video = document.createElement('video')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!

    // Request camera access
    navigator.mediaDevices.getUserMedia({
      video: {
        facingMode,
        width: { ideal: width },
        height: { ideal: height }
      }
    })
    .then(stream => {
      video.srcObject = stream
      video.play()

      video.onloadedmetadata = () => {
        // Set canvas size to video dimensions
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        // Draw video frame to canvas
        context.drawImage(video, 0, 0)

        // Convert to blob
        canvas.toBlob(
          blob => {
            if (blob) {
              const dataUrl = canvas.toDataURL('image/jpeg', quality)
              resolve({
                blob,
                dataUrl,
                width: canvas.width,
                height: canvas.height
              })
            } else {
              reject(new Error('Failed to capture photo'))
            }

            // Stop camera stream
            stream.getTracks().forEach(track => track.stop())
          },
          'image/jpeg',
          quality
        )
      }

      video.onerror = () => {
        reject(new Error('Video playback failed'))
        stream.getTracks().forEach(track => track.stop())
      }
    })
    .catch(error => {
      reject(new Error(`Camera access failed: ${error.message}`))
    })
  })
}

/**
 * Get current geolocation with mobile optimizations
 */
export async function getCurrentLocation(options: GeolocationOptions = {}): Promise<{
  latitude: number
  longitude: number
  accuracy: number
  timestamp: number
}> {
  const {
    enableHighAccuracy = true,
    timeout = 10000,
    maximumAge = 300000 // 5 minutes
  } = options

  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp
        })
      },
      error => {
        let message = 'Location access failed'
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location permission denied'
            break
          case error.POSITION_UNAVAILABLE:
            message = 'Location information unavailable'
            break
          case error.TIMEOUT:
            message = 'Location request timed out'
            break
        }
        reject(new Error(message))
      },
      {
        enableHighAccuracy,
        timeout,
        maximumAge
      }
    )
  })
}

/**
 * Watch position changes for continuous location tracking
 */
export function watchLocation(
  callback: (location: {
    latitude: number
    longitude: number
    accuracy: number
    timestamp: number
  }) => void,
  errorCallback?: (error: string) => void,
  options: GeolocationOptions = {}
): number {
  const {
    enableHighAccuracy = true,
    timeout = 10000,
    maximumAge = 300000
  } = options

  return navigator.geolocation.watchPosition(
    position => {
      callback({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp
      })
    },
    error => {
      if (errorCallback) {
        let message = 'Location tracking failed'
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location permission denied'
            break
          case error.POSITION_UNAVAILABLE:
            message = 'Location information unavailable'
            break
          case error.TIMEOUT:
            message = 'Location request timed out'
            break
        }
        errorCallback(message)
      }
    },
    {
      enableHighAccuracy,
      timeout,
      maximumAge
    }
  )
}

/**
 * Stop watching location
 */
export function stopWatchingLocation(watchId: number): void {
  navigator.geolocation.clearWatch(watchId)
}

/**
 * Check network connectivity and quality
 */
export function getNetworkInfo(): {
  online: boolean
  connection?: {
    effectiveType: string
    downlink: number
    rtt: number
  }
} {
  const connection = (navigator as any).connection ||
                    (navigator as any).mozConnection ||
                    (navigator as any).webkitConnection

  return {
    online: navigator.onLine,
    connection: connection ? {
      effectiveType: connection.effectiveType,
      downlink: connection.downlink,
      rtt: connection.rtt
    } : undefined
  }
}

/**
 * Optimize image for mobile upload based on network conditions
 */
export function getOptimalImageSettings(): {
  maxWidth: number
  maxHeight: number
  quality: number
} {
  const networkInfo = getNetworkInfo()
  const deviceInfo = getDeviceInfo()

  // Default settings for good conditions
  let settings = {
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.8
  }

  // Adjust based on network conditions
  if (networkInfo.connection) {
    const { effectiveType, downlink } = networkInfo.connection

    if (effectiveType === 'slow-2g' || effectiveType === '2g' || downlink < 1) {
      // Poor network - reduce quality significantly
      settings = {
        maxWidth: 800,
        maxHeight: 600,
        quality: 0.6
      }
    } else if (effectiveType === '3g' || downlink < 2) {
      // Medium network - moderate reduction
      settings = {
        maxWidth: 1280,
        maxHeight: 720,
        quality: 0.7
      }
    }
  }

  // Adjust for device capabilities
  if (deviceInfo.isMobile && deviceInfo.screenWidth < 768) {
    // Small mobile screen - further reduce
    settings.maxWidth = Math.min(settings.maxWidth, 1024)
    settings.maxHeight = Math.min(settings.maxHeight, 768)
  }

  return settings
}

/**
 * Detect device orientation for camera optimization
 */
export function getDeviceOrientation(): 'portrait' | 'landscape' {
  return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape'
}

/**
 * Listen for device orientation changes
 */
export function onOrientationChange(callback: (orientation: 'portrait' | 'landscape') => void): () => void {
  const handler = () => {
    callback(getDeviceOrientation())
  }

  window.addEventListener('orientationchange', handler)
  window.addEventListener('resize', handler)

  // Return cleanup function
  return () => {
    window.removeEventListener('orientationchange', handler)
    window.removeEventListener('resize', handler)
  }
}

/**
 * Check battery status for power management
 */
export async function getBatteryInfo(): Promise<{
  level: number
  charging: boolean
  chargingTime: number
  dischargingTime: number
} | null> {
  if ('getBattery' in navigator) {
    const battery = await (navigator as any).getBattery()
    return {
      level: battery.level,
      charging: battery.charging,
      chargingTime: battery.chargingTime,
      dischargingTime: battery.dischargingTime
    }
  }

  return null
}

/**
 * Optimize performance based on device capabilities
 */
export function getPerformanceSettings(): {
  enableAnimations: boolean
  enableHighQualityImages: boolean
  enableBackgroundSync: boolean
  syncInterval: number
} {
  const deviceInfo = getDeviceInfo()
  const networkInfo = getNetworkInfo()

  // Default settings
  const settings = {
    enableAnimations: true,
    enableHighQualityImages: true,
    enableBackgroundSync: true,
    syncInterval: 5 * 60 * 1000 // 5 minutes
  }

  // Adjust for mobile devices
  if (deviceInfo.isMobile) {
    settings.enableAnimations = false // Reduce battery usage
    settings.enableHighQualityImages = networkInfo.connection?.effectiveType !== 'slow-2g'
    settings.syncInterval = 10 * 60 * 1000 // 10 minutes for mobile
  }

  // Adjust for poor network
  if (networkInfo.connection && networkInfo.connection.downlink < 1) {
    settings.enableBackgroundSync = false // Disable background sync on poor network
    settings.enableHighQualityImages = false
  }

  return settings
}

/**
 * Handle app visibility changes for mobile optimization
 */
export function onVisibilityChange(
  onVisible: () => void,
  onHidden: () => void
): () => void {
  const handler = () => {
    if (document.hidden) {
      onHidden()
    } else {
      onVisible()
    }
  }

  document.addEventListener('visibilitychange', handler)

  return () => {
    document.removeEventListener('visibilitychange', handler)
  }
}

/**
 * Request wake lock to prevent screen from turning off during inspections
 */
export async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  if ('wakeLock' in navigator) {
    try {
      return await (navigator as any).wakeLock.request('screen')
    } catch (error) {
      console.warn('Wake lock request failed:', error)
      return null
    }
  }

  return null
}

/**
 * Vibrate device for user feedback (mobile only)
 */
export function vibrate(pattern: number | number[]): void {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern)
  }
}

/**
 * Check if device supports WebGL for advanced features
 */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(window.WebGLRenderingContext &&
             canvas.getContext('webgl'))
  } catch (e) {
    return false
  }
}

/**
 * Get optimal touch target size for mobile devices
 */
export function getOptimalTouchTargetSize(): number {
  const deviceInfo = getDeviceInfo()

  if (deviceInfo.isMobile) {
    // Apple's Human Interface Guidelines recommend 44pt minimum
    // Convert to pixels (assuming 2x pixel ratio for retina)
    return Math.max(44, 44 * deviceInfo.pixelRatio)
  }

  return 44 // Default minimum
}

/**
 * Detect if user is likely typing on a virtual keyboard
 */
export function isVirtualKeyboardActive(): boolean {
  const deviceInfo = getDeviceInfo()

  if (!deviceInfo.isMobile) return false

  // Check if viewport height has changed significantly (keyboard open)
  const viewportHeight = window.visualViewport?.height || window.innerHeight
  const windowHeight = window.innerHeight

  return viewportHeight < windowHeight * 0.8 // Keyboard likely open if viewport is less than 80% of window
}