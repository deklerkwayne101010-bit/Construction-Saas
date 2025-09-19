/**
 * PWA Integration - Main entry point for all PWA functionality
 * This file integrates all PWA components and provides a unified API
 */

import { pwaUtils } from './pwa-utils';
import { getOfflineStorage } from './offline-storage';
import { syncManager } from './background-sync';
import { getOfflineQueue } from './offline-queue';
import { getOfflineDataManager } from './offline-data-manager';

// Initialize all PWA components
export async function initializePWA(): Promise<void> {
  try {
    // Initialize PWA utilities (service worker, install prompts, network monitoring)
    await pwaUtils; // This triggers the initialization

    // Initialize offline storage
    await getOfflineStorage();

    // Initialize offline queue
    getOfflineQueue();

    // Initialize data manager
    getOfflineDataManager();

    console.log('✅ PWA fully initialized');

    // Set up global error handlers for offline scenarios
    setupGlobalErrorHandlers();

    // Register periodic sync if supported
    if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
      try {
        await pwaUtils.registerPeriodicSync('periodic-sync', { minInterval: 5 * 60 * 1000 }); // 5 minutes
      } catch (error) {
        console.log('Periodic sync not supported or failed to register:', error);
      }
    }

  } catch (error) {
    console.error('❌ Failed to initialize PWA:', error);
  }
}

// Global error handlers for offline scenarios
function setupGlobalErrorHandlers(): void {
  // Handle fetch errors
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    try {
      const response = await originalFetch(...args);
      return response;
    } catch (error) {
      // If offline, queue the request
      if (!navigator.onLine) {
        const [url, options] = args;
        if (typeof url === 'string' && options?.method !== 'GET') {
          console.log('Queuing request for offline processing:', url);
          await getOfflineQueue().add({
            url,
            method: options?.method || 'GET',
            body: options?.body,
            headers: options?.headers as Record<string, string>,
            priority: 'normal'
          });
        }
      }
      throw error;
    }
  };

  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    if (!navigator.onLine && event.reason?.message?.includes('fetch')) {
      console.log('Suppressed offline fetch error');
      event.preventDefault();
    }
  });
}

// PWA Status and Health Check
export interface PWAHealthStatus {
  serviceWorker: boolean;
  offlineStorage: boolean;
  backgroundSync: boolean;
  networkOnline: boolean;
  installable: boolean;
  installed: boolean;
  offlineDataCount: number;
  pendingSyncCount: number;
  queuedRequestsCount: number;
}

export async function getPWAHealthStatus(): Promise<PWAHealthStatus> {
  const status: PWAHealthStatus = {
    serviceWorker: false,
    offlineStorage: false,
    backgroundSync: false,
    networkOnline: navigator.onLine,
    installable: pwaUtils.isInstallable(),
    installed: pwaUtils.isInstalled(),
    offlineDataCount: 0,
    pendingSyncCount: 0,
    queuedRequestsCount: 0
  };

  // Check service worker
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      status.serviceWorker = !!registration;
    } catch (error) {
      console.error('Service worker check failed:', error);
    }
  }

  // Check offline storage
  try {
    const storage = await getOfflineStorage();
    const stats = await storage.getStorageStats();
    status.offlineStorage = true;
    status.offlineDataCount = stats.inspections + stats.findings + stats.photos;
  } catch (error) {
    console.error('Offline storage check failed:', error);
  }

  // Check background sync
  status.backgroundSync = !syncManager.isSyncing();

  // Check queued requests
  try {
    const queueStats = getOfflineQueue().getStats();
    status.queuedRequestsCount = queueStats.total;
    status.pendingSyncCount = queueStats.pending;
  } catch (error) {
    console.error('Queue check failed:', error);
  }

  return status;
}

// Comprehensive sync function
export async function performFullSync(): Promise<{
  success: boolean;
  synced: number;
  conflicts: number;
  errors: string[];
  duration: number;
}> {
  const startTime = Date.now();

  try {
    // Perform smart sync with conflict resolution
    const dataManager = getOfflineDataManager();
    const result = await dataManager.syncWithConflictResolution();

    // Process any queued requests
    const queue = getOfflineQueue();
    await queue.processQueue();

    const duration = Date.now() - startTime;

    return {
      success: result.errors.length === 0,
      synced: result.synced,
      conflicts: result.conflicts.length,
      errors: result.errors,
      duration
    };

  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      success: false,
      synced: 0,
      conflicts: 0,
      errors: [`Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
      duration
    };
  }
}

// Emergency data export
export async function exportEmergencyData(): Promise<string> {
  try {
    const dataManager = getOfflineDataManager();
    const offlineData = await dataManager.exportOfflineData();

    // Also include queue data
    const queue = getOfflineQueue();
    const queuedRequests = queue.getQueuedRequests();

    const emergencyData = {
      offlineData: JSON.parse(offlineData),
      queuedRequests,
      exportTimestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href
    };

    return JSON.stringify(emergencyData, null, 2);
  } catch (error) {
    throw new Error(`Emergency export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Clear all offline data (use with caution)
export async function clearAllOfflineData(): Promise<void> {
  try {
    // Clear offline storage
    const storage = await getOfflineStorage();
    await storage.clearAllData();

    // Clear queue
    const queue = getOfflineQueue();
    queue.clearQueue();

    // Clear conflicts
    const dataManager = getOfflineDataManager();
    // Note: conflicts are stored in localStorage, so we need to clear them manually
    localStorage.removeItem('construction_saas_sync_conflicts');

    console.log('✅ All offline data cleared');
  } catch (error) {
    console.error('❌ Failed to clear offline data:', error);
    throw error;
  }
}

// Utility functions for common PWA operations
export const PWA = {
  // Core functionality
  initialize: initializePWA,
  getHealthStatus: getPWAHealthStatus,
  performFullSync,

  // Components
  utils: pwaUtils,
  storage: getOfflineStorage,
  sync: syncManager,
  queue: getOfflineQueue,
  dataManager: getOfflineDataManager,

  // Utilities
  exportEmergencyData,
  clearAllOfflineData,

  // Status checks
  isOnline: () => navigator.onLine,
  isInstalled: () => pwaUtils.isInstalled(),
  isInstallable: () => pwaUtils.isInstallable(),
  getNetworkStatus: () => pwaUtils.getNetworkStatus()
};

// Auto-initialize when in browser environment
if (typeof window !== 'undefined') {
  // Initialize after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initializePWA();
    });
  } else {
    initializePWA();
  }
}

export default PWA;