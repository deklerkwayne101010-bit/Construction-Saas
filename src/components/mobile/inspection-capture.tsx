'use client'

import { useState, useRef, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Camera,
  RotateCcw,
  MapPin,
  Save,
  X,
  CheckCircle,
  AlertCircle,
  Upload,
  Image as ImageIcon
} from 'lucide-react'
import { capturePhoto, getCurrentLocation, getDeviceInfo } from '@/lib/mobile-utils'
import { cn } from '@/lib/utils'

interface CapturedPhoto {
  id: string
  blob: Blob
  dataUrl: string
  timestamp: Date
  location?: {
    latitude: number
    longitude: number
    accuracy: number
  }
  notes?: string
}

interface InspectionFinding {
  id: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  area?: string
  photos: CapturedPhoto[]
}

export function InspectionCapture() {
  const [isCapturing, setIsCapturing] = useState(false)
  const [photos, setPhotos] = useState<CapturedPhoto[]>([])
  const [findings, setFindings] = useState<InspectionFinding[]>([])
  const [currentFinding, setCurrentFinding] = useState<Partial<InspectionFinding>>({
    severity: 'medium',
    photos: []
  })
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [deviceInfo, setDeviceInfo] = useState(getDeviceInfo())
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const handleOnlineStatus = () => setIsOnline(navigator.onLine)
    window.addEventListener('online', handleOnlineStatus)
    window.addEventListener('offline', handleOnlineStatus)

    return () => {
      window.removeEventListener('online', handleOnlineStatus)
      window.removeEventListener('offline', handleOnlineStatus)
    }
  }, [])

  const startCamera = async () => {
    try {
      setIsCapturing(true)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
    } catch (error) {
      console.error('Failed to start camera:', error)
      alert('Camera access failed. Please check permissions.')
      setIsCapturing(false)
    }
  }

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => track.stop())
      videoRef.current.srcObject = null
    }
    setIsCapturing(false)
  }

  const takePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return

    try {
      const canvas = canvasRef.current
      const video = videoRef.current
      const context = canvas.getContext('2d')!

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0)

      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
        }, 'image/jpeg', 0.8)
      })

      const dataUrl = canvas.toDataURL('image/jpeg', 0.8)

      // Get location if available
      let location
      try {
        location = await getCurrentLocation()
      } catch (error) {
        console.warn('Could not get location:', error)
      }

      const newPhoto: CapturedPhoto = {
        id: Date.now().toString(),
        blob,
        dataUrl,
        timestamp: new Date(),
        location
      }

      setPhotos(prev => [...prev, newPhoto])

      // Add to current finding if we're in finding mode
      if (currentFinding.id) {
        setCurrentFinding(prev => ({
          ...prev,
          photos: [...(prev.photos || []), newPhoto]
        }))
      }

    } catch (error) {
      console.error('Failed to capture photo:', error)
      alert('Failed to capture photo. Please try again.')
    }
  }

  const addFinding = () => {
    if (!currentFinding.description?.trim()) {
      alert('Please enter a description for the finding.')
      return
    }

    const newFinding: InspectionFinding = {
      id: Date.now().toString(),
      description: currentFinding.description,
      severity: currentFinding.severity || 'medium',
      area: currentFinding.area,
      photos: currentFinding.photos || []
    }

    setFindings(prev => [...prev, newFinding])
    setCurrentFinding({
      severity: 'medium',
      photos: []
    })
  }

  const removePhoto = (photoId: string) => {
    setPhotos(prev => prev.filter(p => p.id !== photoId))
    setCurrentFinding(prev => ({
      ...prev,
      photos: prev.photos?.filter(p => p.id !== photoId) || []
    }))
  }

  const saveInspection = async () => {
    try {
      // In a real app, this would save to the backend
      const inspectionData = {
        findings,
        photos,
        timestamp: new Date(),
        deviceInfo,
        location: photos[0]?.location
      }

      console.log('Saving inspection:', inspectionData)
      alert('Inspection saved successfully!')

      // Reset form
      setPhotos([])
      setFindings([])
      setCurrentFinding({ severity: 'medium', photos: [] })

    } catch (error) {
      console.error('Failed to save inspection:', error)
      alert('Failed to save inspection. Please try again.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Camera Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Camera Capture
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isCapturing ? (
            <Button
              onClick={startCamera}
              className="w-full h-32 flex flex-col gap-2"
              variant="outline"
            >
              <Camera className="h-8 w-8" />
              <span>Start Camera</span>
            </Button>
          ) : (
            <div className="space-y-4">
              <div className="relative bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  className="w-full h-64 object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
                  <Button
                    onClick={takePhoto}
                    size="lg"
                    className="rounded-full w-16 h-16"
                  >
                    <Camera className="h-6 w-6" />
                  </Button>
                </div>
              </div>
              <Button onClick={stopCamera} variant="outline" className="w-full">
                <X className="h-4 w-4 mr-2" />
                Stop Camera
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Captured Photos */}
      {photos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Captured Photos ({photos.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {photos.map((photo) => (
                <div key={photo.id} className="relative group">
                  <img
                    src={photo.dataUrl}
                    alt="Captured"
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  <Button
                    onClick={() => removePhoto(photo.id)}
                    size="sm"
                    variant="destructive"
                    className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  {photo.location && (
                    <div className="absolute bottom-1 left-1">
                      <MapPin className="h-3 w-3 text-white drop-shadow" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Finding */}
      <Card>
        <CardHeader>
          <CardTitle>Add Finding</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe the finding..."
              value={currentFinding.description || ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCurrentFinding(prev => ({
                ...prev,
                description: e.target.value
              }))}
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="severity">Severity</Label>
              <select
                id="severity"
                value={currentFinding.severity}
                onChange={(e) => setCurrentFinding(prev => ({
                  ...prev,
                  severity: e.target.value as any
                }))}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>

            <div>
              <Label htmlFor="area">Area (Optional)</Label>
              <Input
                id="area"
                placeholder="e.g., Kitchen, Bathroom"
                value={currentFinding.area || ''}
                onChange={(e) => setCurrentFinding(prev => ({
                  ...prev,
                  area: e.target.value
                }))}
                className="mt-1"
              />
            </div>
          </div>

          <Button onClick={addFinding} className="w-full">
            <CheckCircle className="h-4 w-4 mr-2" />
            Add Finding
          </Button>
        </CardContent>
      </Card>

      {/* Findings List */}
      {findings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Findings ({findings.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {findings.map((finding) => (
                <div key={finding.id} className="border rounded-lg p-3">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium">{finding.description}</p>
                      {finding.area && (
                        <p className="text-sm text-gray-600">Area: {finding.area}</p>
                      )}
                    </div>
                    <Badge
                      variant={
                        finding.severity === 'critical' ? 'destructive' :
                        finding.severity === 'high' ? 'default' :
                        'secondary'
                      }
                    >
                      {finding.severity}
                    </Badge>
                  </div>
                  {finding.photos.length > 0 && (
                    <div className="flex gap-2 mt-2">
                      {finding.photos.map((photo) => (
                        <img
                          key={photo.id}
                          src={photo.dataUrl}
                          alt="Finding"
                          className="w-12 h-12 object-cover rounded"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Save Inspection */}
      {(photos.length > 0 || findings.length > 0) && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-4">
              {!isOnline && (
                <div className="flex items-center gap-2 text-orange-600">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm">Offline - Data will be synced when online</span>
                </div>
              )}
            </div>
            <Button onClick={saveInspection} className="w-full" size="lg">
              <Save className="h-4 w-4 mr-2" />
              Save Inspection
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}