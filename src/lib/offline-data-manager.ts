/**
 * Offline data management utilities with conflict resolution
 */

import { getOfflineStorage, OfflineInspection, OfflineFinding, OfflinePhoto } from './offline-storage';
import { syncManager } from './background-sync';
import { getOfflineQueue } from './offline-queue';

export interface SyncConflict {
  id: string;
  type: 'inspection' | 'finding' | 'photo';
  localData: any;
  serverData: any;
  conflictFields: string[];
  resolution?: 'local' | 'server' | 'merge' | 'manual';
  timestamp: number;
}

export interface DataSyncResult {
  synced: number;
  conflicts: SyncConflict[];
  errors: string[];
}

export class OfflineDataManager {
  private conflicts: SyncConflict[] = [];
  private readonly conflictStorageKey = 'construction_saas_sync_conflicts';

  constructor() {
    this.loadConflictsFromStorage();
  }

  // Enhanced sync with conflict detection
  async syncWithConflictResolution(): Promise<DataSyncResult> {
    const result: DataSyncResult = {
      synced: 0,
      conflicts: [],
      errors: []
    };

    try {
      // Get pending offline data
      const offlineStorage = await getOfflineStorage();
      const pendingInspections = await offlineStorage.getPendingSyncItems();

      if (pendingInspections.length === 0) {
        return result;
      }

      // Check for conflicts before syncing
      const conflicts = await this.detectConflicts(pendingInspections);

      if (conflicts.length > 0) {
        result.conflicts = conflicts;
        // Auto-resolve simple conflicts
        await this.autoResolveConflicts(conflicts);
      }

      // Perform sync
      const syncResult = await syncManager.startSync();
      result.synced = syncResult.syncedInspections + syncResult.syncedFindings + syncResult.syncedPhotos;

      if (!syncResult.success) {
        result.errors = syncResult.errors;
      }

    } catch (error) {
      result.errors.push(`Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  // Detect conflicts between local and server data
  private async detectConflicts(pendingInspections: OfflineInspection[]): Promise<SyncConflict[]> {
    const conflicts: SyncConflict[] = [];

    for (const inspection of pendingInspections) {
      try {
        // Check if inspection exists on server
        const serverInspection = await this.fetchServerInspection(inspection.id);

        if (serverInspection) {
          // Compare timestamps and data
          const conflictFields = this.compareInspections(inspection, serverInspection);
          if (conflictFields.length > 0) {
            conflicts.push({
              id: inspection.id,
              type: 'inspection',
              localData: inspection,
              serverData: serverInspection,
              conflictFields,
              timestamp: Date.now()
            });
          }
        }

        // Check findings for conflicts
        const findings = await this.getOfflineFindings(inspection.id);
        for (const finding of findings) {
          const serverFinding = await this.fetchServerFinding(finding.id);
          if (serverFinding) {
            const conflictFields = this.compareFindings(finding, serverFinding);
            if (conflictFields.length > 0) {
              conflicts.push({
                id: finding.id,
                type: 'finding',
                localData: finding,
                serverData: serverFinding,
                conflictFields,
                timestamp: Date.now()
              });
            }
          }
        }

      } catch (error) {
        console.error(`Error detecting conflicts for inspection ${inspection.id}:`, error);
      }
    }

    return conflicts;
  }

  // Auto-resolve conflicts based on rules
  private async autoResolveConflicts(conflicts: SyncConflict[]): Promise<void> {
    for (const conflict of conflicts) {
      const resolution = this.determineAutoResolution(conflict);
      if (resolution !== 'manual') {
        await this.resolveConflict(conflict.id, resolution);
      }
    }
  }

  // Determine automatic resolution strategy
  private determineAutoResolution(conflict: SyncConflict): 'local' | 'server' | 'merge' | 'manual' {
    // Simple rule: if local data is newer and no critical fields conflict, use local
    if (conflict.type === 'inspection') {
      const localTime = new Date(conflict.localData.updated_at).getTime();
      const serverTime = new Date(conflict.serverData.updated_at).getTime();

      if (localTime > serverTime) {
        // Local is newer, prefer local for non-critical fields
        const criticalFields = ['project_id', 'scheduled_date'];
        const hasCriticalConflict = conflict.conflictFields.some(field =>
          criticalFields.includes(field)
        );

        if (!hasCriticalConflict) {
          return 'local';
        }
      }
    }

    // For findings, prefer local if it's more recent
    if (conflict.type === 'finding') {
      const localTime = new Date(conflict.localData.updated_at).getTime();
      const serverTime = new Date(conflict.serverData.updated_at).getTime();

      if (localTime > serverTime) {
        return 'local';
      }
    }

    // Default to manual resolution for complex conflicts
    return 'manual';
  }

  // Resolve a specific conflict
  async resolveConflict(conflictId: string, resolution: 'local' | 'server' | 'merge'): Promise<void> {
    const conflict = this.conflicts.find(c => c.id === conflictId);
    if (!conflict) return;

    conflict.resolution = resolution;

    try {
      const offlineStorage = await getOfflineStorage();

      switch (conflict.type) {
        case 'inspection':
          if (resolution === 'local') {
            // Keep local data, mark for sync
            await offlineStorage.updateSyncStatus(conflict.id, 'pending');
          } else if (resolution === 'server') {
            // Delete local data
            await offlineStorage.deleteInspection(conflict.id);
          } else if (resolution === 'merge') {
            // Merge data (simplified)
            const merged = this.mergeInspectionData(conflict.localData, conflict.serverData);
            await offlineStorage.saveInspection(merged);
          }
          break;

        case 'finding':
          if (resolution === 'local') {
            // Keep local finding
          } else if (resolution === 'server') {
            // Delete local finding
            await offlineStorage.deleteFinding(conflict.id);
          }
          break;
      }

      // Remove from conflicts list
      this.conflicts = this.conflicts.filter(c => c.id !== conflictId);
      this.saveConflictsToStorage();

    } catch (error) {
      console.error(`Failed to resolve conflict ${conflictId}:`, error);
    }
  }

  // Merge conflicting data
  private mergeInspectionData(local: OfflineInspection, server: any): OfflineInspection {
    return {
      ...local,
      notes: local.notes || server.notes,
      status: server.status === 'COMPLETED' ? server.status : local.status,
      updated_at: new Date().toISOString()
    };
  }

  // Compare inspections for conflicts
  private compareInspections(local: OfflineInspection, server: any): string[] {
    const conflicts: string[] = [];

    if (local.notes !== server.notes) conflicts.push('notes');
    if (local.status !== server.status) conflicts.push('status');
    if (local.scheduled_date !== server.scheduled_date) conflicts.push('scheduled_date');

    return conflicts;
  }

  // Compare findings for conflicts
  private compareFindings(local: OfflineFinding, server: any): string[] {
    const conflicts: string[] = [];

    if (local.description !== server.description) conflicts.push('description');
    if (local.severity !== server.severity) conflicts.push('severity');
    if (local.status !== server.status) conflicts.push('status');

    return conflicts;
  }

  // Get offline findings for an inspection
  private async getOfflineFindings(inspectionId: string): Promise<OfflineFinding[]> {
    const offlineStorage = await getOfflineStorage();
    return offlineStorage.getFindingsByInspection(inspectionId);
  }

  // Fetch server data (mock implementations - replace with actual API calls)
  private async fetchServerInspection(id: string): Promise<any> {
    try {
      const response = await fetch(`/api/inspections/${id}`);
      if (response.ok) {
        return response.json();
      }
    } catch (error) {
      console.error('Failed to fetch server inspection:', error);
    }
    return null;
  }

  private async fetchServerFinding(id: string): Promise<any> {
    // Similar implementation for findings
    return null;
  }

  // Get unresolved conflicts
  getUnresolvedConflicts(): SyncConflict[] {
    return this.conflicts.filter(c => !c.resolution);
  }

  // Get resolved conflicts
  getResolvedConflicts(): SyncConflict[] {
    return this.conflicts.filter(c => c.resolution);
  }

  // Clear old resolved conflicts
  clearOldResolvedConflicts(daysOld: number = 7): void {
    const cutoffTime = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
    this.conflicts = this.conflicts.filter(c =>
      !c.resolution || c.timestamp > cutoffTime
    );
    this.saveConflictsToStorage();
  }

  // Storage methods for conflicts
  private saveConflictsToStorage(): void {
    try {
      localStorage.setItem(this.conflictStorageKey, JSON.stringify(this.conflicts));
    } catch (error) {
      console.error('Failed to save conflicts to storage:', error);
    }
  }

  private loadConflictsFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.conflictStorageKey);
      if (stored) {
        this.conflicts = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load conflicts from storage:', error);
      this.conflicts = [];
    }
  }

  // Data validation and cleanup
  async validateOfflineData(): Promise<{ valid: number; invalid: number; errors: string[] }> {
    const result = { valid: 0, invalid: 0, errors: [] as string[] };

    try {
      const offlineStorage = await getOfflineStorage();
      const inspections = await offlineStorage.getAllInspections();

      for (const inspection of inspections) {
        if (this.validateInspection(inspection)) {
          result.valid++;
        } else {
          result.invalid++;
          result.errors.push(`Invalid inspection: ${inspection.id}`);
        }
      }
    } catch (error) {
      result.errors.push(`Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  private validateInspection(inspection: OfflineInspection): boolean {
    // Basic validation rules
    if (!inspection.id || !inspection.project_id) return false;
    if (!inspection.created_at || !inspection.updated_at) return false;
    if (!['IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(inspection.status)) return false;

    return true;
  }

  // Data export/import for backup
  async exportOfflineData(): Promise<string> {
    try {
      const offlineStorage = await getOfflineStorage();
      const data = {
        inspections: await offlineStorage.getAllInspections(),
        timestamp: new Date().toISOString(),
        version: '1.0'
      };
      return JSON.stringify(data, null, 2);
    } catch (error) {
      throw new Error(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async importOfflineData(jsonData: string): Promise<{ imported: number; errors: string[] }> {
    const result = { imported: 0, errors: [] as string[] };

    try {
      const data = JSON.parse(jsonData);
      const offlineStorage = await getOfflineStorage();

      if (data.inspections && Array.isArray(data.inspections)) {
        for (const inspection of data.inspections) {
          try {
            await offlineStorage.saveInspection(inspection);
            result.imported++;
          } catch (error) {
            result.errors.push(`Failed to import inspection ${inspection.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
      }
    } catch (error) {
      result.errors.push(`Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }
}

// Singleton instance
let offlineDataManagerInstance: OfflineDataManager | null = null;

export function getOfflineDataManager(): OfflineDataManager {
  if (!offlineDataManagerInstance) {
    offlineDataManagerInstance = new OfflineDataManager();
  }
  return offlineDataManagerInstance;
}

// Utility functions
export async function performSmartSync(): Promise<DataSyncResult> {
  const manager = getOfflineDataManager();
  return manager.syncWithConflictResolution();
}

export function getSyncConflicts(): SyncConflict[] {
  const manager = getOfflineDataManager();
  return manager.getUnresolvedConflicts();
}

export async function resolveSyncConflict(conflictId: string, resolution: 'local' | 'server' | 'merge'): Promise<void> {
  const manager = getOfflineDataManager();
  return manager.resolveConflict(conflictId, resolution);
}