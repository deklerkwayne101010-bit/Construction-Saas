/**
 * Background sync utilities for offline inspection data
 */

import { getOfflineStorage, OfflineInspection, OfflineFinding, OfflinePhoto } from './offline-storage'

export interface SyncResult {
  success: boolean
  syncedInspections: number
  syncedFindings: number
  syncedPhotos: number
  errors: string[]
}

export interface SyncProgress {
  stage: 'preparing' | 'syncing_inspections' | 'syncing_findings' | 'syncing_photos' | 'completed' | 'failed'
  progress: number
  message: string
  totalItems: number
  processedItems: number
}

export class BackgroundSync {
  private syncInProgress = false
  private progressCallback?: (progress: SyncProgress) => void

  constructor(progressCallback?: (progress: SyncProgress) => void) {
    this.progressCallback = progressCallback
  }

  async syncOfflineData(): Promise<SyncResult> {
    if (this.syncInProgress) {
      throw new Error('Sync already in progress')
    }

    this.syncInProgress = true
    const result: SyncResult = {
      success: false,
      syncedInspections: 0,
      syncedFindings: 0,
      syncedPhotos: 0,
      errors: []
    }

    try {
      this.updateProgress('preparing', 0, 'Preparing sync...', 0, 0)

      const offlineStorage = await getOfflineStorage()
      const pendingInspections = await offlineStorage.getPendingSyncItems()

      if (pendingInspections.length === 0) {
        this.updateProgress('completed', 100, 'No data to sync', 0, 0)
        result.success = true
        return result
      }

      this.updateProgress('syncing_inspections', 10, `Syncing ${pendingInspections.length} inspections...`, pendingInspections.length, 0)

      // Sync inspections first
      for (let i = 0; i < pendingInspections.length; i++) {
        const inspection = pendingInspections[i]
        try {
          await this.syncInspection(inspection)
          await offlineStorage.updateSyncStatus(inspection.id, 'synced')
          result.syncedInspections++

          const progress = 10 + (i / pendingInspections.length) * 30
          this.updateProgress('syncing_inspections', progress, `Synced inspection ${i + 1}/${pendingInspections.length}`, pendingInspections.length, i + 1)
        } catch (error) {
          console.error(`Failed to sync inspection ${inspection.id}:`, error)
          await offlineStorage.updateSyncStatus(inspection.id, 'failed')
          result.errors.push(`Inspection ${inspection.id}: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      }

      // Sync findings
      this.updateProgress('syncing_findings', 40, 'Syncing findings...', 0, 0)
      const allFindings = await this.getAllOfflineFindings(offlineStorage, pendingInspections)

      for (let i = 0; i < allFindings.length; i++) {
        const finding = allFindings[i]
        try {
          await this.syncFinding(finding)
          result.syncedFindings++

          const progress = 40 + (i / allFindings.length) * 30
          this.updateProgress('syncing_findings', progress, `Synced finding ${i + 1}/${allFindings.length}`, allFindings.length, i + 1)
        } catch (error) {
          console.error(`Failed to sync finding ${finding.id}:`, error)
          result.errors.push(`Finding ${finding.id}: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      }

      // Sync photos
      this.updateProgress('syncing_photos', 70, 'Syncing photos...', 0, 0)
      const allPhotos = await this.getAllOfflinePhotos(offlineStorage, pendingInspections)

      for (let i = 0; i < allPhotos.length; i++) {
        const photo = allPhotos[i]
        try {
          await this.syncPhoto(photo)
          result.syncedPhotos++

          const progress = 70 + (i / allPhotos.length) * 30
          this.updateProgress('syncing_photos', progress, `Synced photo ${i + 1}/${allPhotos.length}`, allPhotos.length, i + 1)
        } catch (error) {
          console.error(`Failed to sync photo ${photo.id}:`, error)
          result.errors.push(`Photo ${photo.id}: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      }

      result.success = result.errors.length === 0
      this.updateProgress('completed', 100, `Sync completed. ${result.syncedInspections} inspections, ${result.syncedFindings} findings, ${result.syncedPhotos} photos synced.`, 0, 0)

    } catch (error) {
      console.error('Sync failed:', error)
      result.errors.push(`Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
      this.updateProgress('failed', 0, 'Sync failed', 0, 0)
    } finally {
      this.syncInProgress = false
    }

    return result
  }

  private async syncInspection(inspection: OfflineInspection): Promise<void> {
    const response = await fetch('/api/inspections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        project_id: inspection.project_id,
        inspector_id: inspection.inspector_id,
        scheduled_date: inspection.scheduled_date,
        status: inspection.status,
        notes: inspection.notes,
        latitude: inspection.latitude,
        longitude: inspection.longitude,
        accuracy: inspection.accuracy
      })
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to sync inspection')
    }
  }

  private async syncFinding(finding: OfflineFinding): Promise<void> {
    // Extract the server-side inspection ID from the offline ID
    const inspectionId = finding.inspection_id.replace('offline_', '')

    const response = await fetch(`/api/inspections/${inspectionId}/findings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        description: finding.description,
        severity: finding.severity,
        status: finding.status,
        area: finding.area,
        measurements: finding.measurements
      })
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to sync finding')
    }
  }

  private async syncPhoto(photo: OfflinePhoto): Promise<void> {
    const formData = new FormData()

    // Extract server-side IDs
    const inspectionId = photo.inspection_id?.replace('offline_', '')
    const findingId = photo.finding_id?.replace('offline_', '')

    formData.append('file', photo.blob)
    formData.append('inspection_id', inspectionId || '')
    if (findingId) {
      formData.append('finding_id', findingId)
    }
    if (photo.latitude) {
      formData.append('latitude', photo.latitude.toString())
    }
    if (photo.longitude) {
      formData.append('longitude', photo.longitude.toString())
    }
    if (photo.accuracy) {
      formData.append('accuracy', photo.accuracy.toString())
    }

    const response = await fetch('/api/inspections/photos', {
      method: 'POST',
      body: formData
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to sync photo')
    }
  }

  private async getAllOfflineFindings(offlineStorage: any, inspections: OfflineInspection[]): Promise<OfflineFinding[]> {
    const allFindings: OfflineFinding[] = []

    for (const inspection of inspections) {
      const findings = await offlineStorage.getFindingsByInspection(inspection.id)
      allFindings.push(...findings)
    }

    return allFindings
  }

  private async getAllOfflinePhotos(offlineStorage: any, inspections: OfflineInspection[]): Promise<OfflinePhoto[]> {
    const allPhotos: OfflinePhoto[] = []

    for (const inspection of inspections) {
      const photos = await offlineStorage.getPhotosByInspection(inspection.id)
      allPhotos.push(...photos)
    }

    return allPhotos
  }

  private updateProgress(
    stage: SyncProgress['stage'],
    progress: number,
    message: string,
    totalItems: number,
    processedItems: number
  ): void {
    if (this.progressCallback) {
      this.progressCallback({
        stage,
        progress,
        message,
        totalItems,
        processedItems
      })
    }
  }

  isSyncing(): boolean {
    return this.syncInProgress
  }
}

// Global sync manager
class SyncManager {
  private sync: BackgroundSync | null = null
  private eventListeners: ((result: SyncResult) => void)[] = []

  initialize(progressCallback?: (progress: SyncProgress) => void): void {
    this.sync = new BackgroundSync(progressCallback)
  }

  async startSync(): Promise<SyncResult> {
    if (!this.sync) {
      throw new Error('Sync manager not initialized')
    }

    const result = await this.sync.syncOfflineData()

    // Notify listeners
    this.eventListeners.forEach(listener => {
      try {
        listener(result)
      } catch (error) {
        console.error('Error in sync event listener:', error)
      }
    })

    return result
  }

  onSyncComplete(listener: (result: SyncResult) => void): void {
    this.eventListeners.push(listener)
  }

  removeSyncListener(listener: (result: SyncResult) => void): void {
    const index = this.eventListeners.indexOf(listener)
    if (index > -1) {
      this.eventListeners.splice(index, 1)
    }
  }

  isSyncing(): boolean {
    return this.sync?.isSyncing() || false
  }
}

// Export singleton instance
export const syncManager = new SyncManager()

// Auto-sync when coming back online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('Connection restored, starting background sync...')
    syncManager.startSync().catch(error => {
      console.error('Auto-sync failed:', error)
    })
  })

  // Periodic sync check (every 5 minutes when online)
  setInterval(() => {
    if (navigator.onLine && !syncManager.isSyncing()) {
      syncManager.startSync().catch(error => {
        console.error('Periodic sync failed:', error)
      })
    }
  }, 5 * 60 * 1000)
}