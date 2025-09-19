/**
 * IndexedDB utilities for offline inspection data storage
 */

export interface OfflineInspection {
  id: string
  project_id: number
  inspector_id?: number
  scheduled_date: string
  status: string
  notes?: string
  latitude?: number
  longitude?: number
  accuracy?: number
  local_photos: OfflinePhoto[]
  findings: OfflineFinding[]
  created_at: string
  updated_at: string
  sync_status: 'pending' | 'syncing' | 'synced' | 'failed'
  last_sync_attempt?: string
}

export interface OfflineFinding {
  id: string
  inspection_id: string
  description: string
  severity: string
  status: string
  area?: string
  measurements?: any
  local_photos: OfflinePhoto[]
  created_at: string
  updated_at: string
}

export interface OfflinePhoto {
  id: string
  inspection_id?: string
  finding_id?: string
  filename: string
  original_name: string
  blob: Blob
  size: number
  mime_type: string
  latitude?: number
  longitude?: number
  accuracy?: number
  exif_data?: any
  created_at: string
  sync_status: 'pending' | 'syncing' | 'synced' | 'failed'
}

class OfflineStorageDB {
  private db: IDBDatabase | null = null
  private readonly dbName = 'ConstructionSaaS_Offline'
  private readonly dbVersion = 1

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion)

      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // Inspections store
        if (!db.objectStoreNames.contains('inspections')) {
          const inspectionsStore = db.createObjectStore('inspections', { keyPath: 'id' })
          inspectionsStore.createIndex('project_id', 'project_id', { unique: false })
          inspectionsStore.createIndex('status', 'status', { unique: false })
          inspectionsStore.createIndex('sync_status', 'sync_status', { unique: false })
        }

        // Findings store
        if (!db.objectStoreNames.contains('findings')) {
          const findingsStore = db.createObjectStore('findings', { keyPath: 'id' })
          findingsStore.createIndex('inspection_id', 'inspection_id', { unique: false })
          findingsStore.createIndex('status', 'status', { unique: false })
        }

        // Photos store
        if (!db.objectStoreNames.contains('photos')) {
          const photosStore = db.createObjectStore('photos', { keyPath: 'id' })
          photosStore.createIndex('inspection_id', 'inspection_id', { unique: false })
          photosStore.createIndex('finding_id', 'finding_id', { unique: false })
          photosStore.createIndex('sync_status', 'sync_status', { unique: false })
        }

        // Sync queue store
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'id' })
        }
      }
    })
  }

  private ensureDB(): IDBDatabase {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.')
    }
    return this.db
  }

  // Inspection operations
  async saveInspection(inspection: OfflineInspection): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readwrite')
      const store = transaction.objectStore('inspections')
      const request = store.put(inspection)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async getInspection(id: string): Promise<OfflineInspection | null> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readonly')
      const store = transaction.objectStore('inspections')
      const request = store.get(id)

      request.onsuccess = () => resolve(request.result || null)
      request.onerror = () => reject(request.error)
    })
  }

  async getAllInspections(): Promise<OfflineInspection[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readonly')
      const store = transaction.objectStore('inspections')
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getInspectionsByProject(projectId: number): Promise<OfflineInspection[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readonly')
      const store = transaction.objectStore('inspections')
      const index = store.index('project_id')
      const request = index.getAll(projectId)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async deleteInspection(id: string): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readwrite')
      const store = transaction.objectStore('inspections')
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  // Finding operations
  async saveFinding(finding: OfflineFinding): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['findings'], 'readwrite')
      const store = transaction.objectStore('findings')
      const request = store.put(finding)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async getFindingsByInspection(inspectionId: string): Promise<OfflineFinding[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['findings'], 'readonly')
      const store = transaction.objectStore('findings')
      const index = store.index('inspection_id')
      const request = index.getAll(inspectionId)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async deleteFinding(id: string): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['findings'], 'readwrite')
      const store = transaction.objectStore('findings')
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  // Photo operations
  async savePhoto(photo: OfflinePhoto): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readwrite')
      const store = transaction.objectStore('photos')
      const request = store.put(photo)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async getPhoto(id: string): Promise<OfflinePhoto | null> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readonly')
      const store = transaction.objectStore('photos')
      const request = store.get(id)

      request.onsuccess = () => resolve(request.result || null)
      request.onerror = () => reject(request.error)
    })
  }

  async getPhotosByInspection(inspectionId: string): Promise<OfflinePhoto[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readonly')
      const store = transaction.objectStore('photos')
      const index = store.index('inspection_id')
      const request = index.getAll(inspectionId)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getPhotosByFinding(findingId: string): Promise<OfflinePhoto[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readonly')
      const store = transaction.objectStore('photos')
      const index = store.index('finding_id')
      const request = index.getAll(findingId)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async deletePhoto(id: string): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readwrite')
      const store = transaction.objectStore('photos')
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  // Sync operations
  async getPendingSyncItems(): Promise<OfflineInspection[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readonly')
      const store = transaction.objectStore('inspections')
      const index = store.index('sync_status')
      const request = index.getAll('pending')

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async updateSyncStatus(id: string, status: OfflineInspection['sync_status']): Promise<void> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['inspections'], 'readwrite')
      const store = transaction.objectStore('inspections')

      // First get the current inspection
      const getRequest = store.get(id)
      getRequest.onsuccess = () => {
        const inspection = getRequest.result
        if (inspection) {
          inspection.sync_status = status
          inspection.last_sync_attempt = new Date().toISOString()

          const putRequest = store.put(inspection)
          putRequest.onsuccess = () => resolve()
          putRequest.onerror = () => reject(putRequest.error)
        } else {
          resolve() // Item not found, nothing to update
        }
      }
      getRequest.onerror = () => reject(getRequest.error)
    })
  }

  // Utility methods
  async clearAllData(): Promise<void> {
    const db = this.ensureDB()
    const stores = ['inspections', 'findings', 'photos', 'sync_queue']

    const promises = stores.map(storeName => {
      return new Promise<void>((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite')
        const store = transaction.objectStore(storeName)
        const request = store.clear()

        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
    })

    await Promise.all(promises)
  }

  async getStorageStats(): Promise<{
    inspections: number
    findings: number
    photos: number
    totalSize: number
  }> {
    const db = this.ensureDB()

    const [inspections, findings, photos] = await Promise.all([
      this.getAllInspections(),
      this.getAllFindings(),
      this.getAllPhotos()
    ])

    const totalSize = photos.reduce((size, photo) => size + photo.size, 0)

    return {
      inspections: inspections.length,
      findings: findings.length,
      photos: photos.length,
      totalSize
    }
  }

  private async getAllFindings(): Promise<OfflineFinding[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['findings'], 'readonly')
      const store = transaction.objectStore('findings')
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  private async getAllPhotos(): Promise<OfflinePhoto[]> {
    const db = this.ensureDB()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['photos'], 'readonly')
      const store = transaction.objectStore('photos')
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
}

// Singleton instance
let offlineStorageInstance: OfflineStorageDB | null = null

export async function getOfflineStorage(): Promise<OfflineStorageDB> {
  if (!offlineStorageInstance) {
    offlineStorageInstance = new OfflineStorageDB()
    await offlineStorageInstance.init()
  }
  return offlineStorageInstance
}

// Utility functions for working with offline data
export function generateOfflineId(): string {
  return `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

export function isOnline(): boolean {
  return navigator.onLine
}

export function createOfflineInspection(
  projectId: number,
  inspectorId?: number,
  latitude?: number,
  longitude?: number,
  accuracy?: number
): OfflineInspection {
  return {
    id: generateOfflineId(),
    project_id: projectId,
    inspector_id: inspectorId,
    scheduled_date: new Date().toISOString(),
    status: 'IN_PROGRESS',
    latitude,
    longitude,
    accuracy,
    local_photos: [],
    findings: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    sync_status: 'pending'
  }
}

export function createOfflineFinding(
  inspectionId: string,
  description: string,
  severity: string,
  area?: string,
  measurements?: any
): OfflineFinding {
  return {
    id: generateOfflineId(),
    inspection_id: inspectionId,
    description,
    severity,
    status: 'OPEN',
    area,
    measurements,
    local_photos: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
}

export function createOfflinePhoto(
  inspectionId: string,
  findingId: string | undefined,
  file: File,
  latitude?: number,
  longitude?: number,
  accuracy?: number
): OfflinePhoto {
  return {
    id: generateOfflineId(),
    inspection_id: inspectionId,
    finding_id: findingId,
    filename: file.name,
    original_name: file.name,
    blob: file,
    size: file.size,
    mime_type: file.type,
    latitude,
    longitude,
    accuracy,
    created_at: new Date().toISOString(),
    sync_status: 'pending'
  }
}