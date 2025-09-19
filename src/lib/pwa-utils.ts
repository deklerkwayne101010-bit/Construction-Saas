/**
 * PWA utilities for service worker management, install prompts, and offline functionality
 */

export interface PWAInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface NetworkStatus {
  online: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

export interface PWABeforeInstallPromptEvent extends Event {
  platforms: string[];
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  prompt(): Promise<void>;
}

export interface BackgroundSyncOptions {
  minDelay?: number;
  maxDelay?: number;
  networkState?: 'online' | 'any';
}

export interface PeriodicSyncOptions {
  minInterval: number;
}

export class PWAUtils {
  private static instance: PWAUtils;
  private serviceWorkerRegistration: ServiceWorkerRegistration | null = null;
  private installPrompt: PWABeforeInstallPromptEvent | null = null;
  private networkStatusCallbacks: ((status: NetworkStatus) => void)[] = [];
  private installPromptCallbacks: ((prompt: PWABeforeInstallPromptEvent) => void)[] = [];

  private constructor() {
    this.initialize();
  }

  static getInstance(): PWAUtils {
    if (!PWAUtils.instance) {
      PWAUtils.instance = new PWAUtils();
    }
    return PWAUtils.instance;
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined') return;

    // Register service worker
    await this.registerServiceWorker();

    // Set up install prompt listener
    this.setupInstallPromptListener();

    // Set up network status monitoring
    this.setupNetworkMonitoring();

    // Set up PWA update handling
    this.setupUpdateHandling();
  }

  private async registerServiceWorker(): Promise<void> {
    if (!('serviceWorker' in navigator)) {
      console.log('Service Worker not supported');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      this.serviceWorkerRegistration = registration;

      console.log('Service Worker registered:', registration);

      // Handle updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              this.notifyUpdateAvailable();
            }
          });
        }
      });

      // Handle messages from service worker
      navigator.serviceWorker.addEventListener('message', (event) => {
        this.handleServiceWorkerMessage(event);
      });

    } catch (error) {
      console.error('Service Worker registration failed:', error);
    }
  }

  private setupInstallPromptListener(): void {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event as PWABeforeInstallPromptEvent;

      // Notify callbacks
      this.installPromptCallbacks.forEach(callback => {
        try {
          callback(this.installPrompt!);
        } catch (error) {
          console.error('Error in install prompt callback:', error);
        }
      });
    });

    window.addEventListener('appinstalled', () => {
      console.log('PWA installed successfully');
      this.installPrompt = null;
    });
  }

  private setupNetworkMonitoring(): void {
    const updateNetworkStatus = () => {
      const status: NetworkStatus = {
        online: navigator.onLine
      };

      // Add connection information if available
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        status.effectiveType = connection.effectiveType;
        status.downlink = connection.downlink;
        status.rtt = connection.rtt;
      }

      // Notify callbacks
      this.networkStatusCallbacks.forEach(callback => {
        try {
          callback(status);
        } catch (error) {
          console.error('Error in network status callback:', error);
        }
      });
    };

    // Initial status
    updateNetworkStatus();

    // Listen for changes
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);

    // Listen for connection changes
    if ('connection' in navigator) {
      (navigator as any).connection.addEventListener('change', updateNetworkStatus);
    }
  }

  private setupUpdateHandling(): void {
    // Check for updates periodically
    setInterval(() => {
      this.checkForUpdates();
    }, 60 * 60 * 1000); // Check every hour
  }

  private handleServiceWorkerMessage(event: MessageEvent): void {
    const { type, data } = event.data;

    switch (type) {
      case 'SYNC_COMPLETED':
        console.log('Background sync completed:', data);
        break;
      case 'SYNC_FAILED':
        console.log('Background sync failed:', data);
        break;
      case 'CACHE_UPDATED':
        console.log('Cache updated:', data);
        break;
      default:
        console.log('Unknown service worker message:', type, data);
    }
  }

  private notifyUpdateAvailable(): void {
    // Show update notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Update Available', {
        body: 'A new version of Construction SaaS is available. Refresh to update.',
        icon: '/icon-192x192.png',
        tag: 'pwa-update'
      });
    }
  }

  // Public API methods

  async checkForUpdates(): Promise<void> {
    if (!this.serviceWorkerRegistration) return;

    try {
      await this.serviceWorkerRegistration.update();
    } catch (error) {
      console.error('Failed to check for updates:', error);
    }
  }

  async updateApp(): Promise<void> {
    if (!this.serviceWorkerRegistration) return;

    const newWorker = this.serviceWorkerRegistration.waiting;
    if (newWorker) {
      newWorker.postMessage({ type: 'SKIP_WAITING' });
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'activated') {
          window.location.reload();
        }
      });
    }
  }

  async promptInstall(): Promise<boolean> {
    if (!this.installPrompt) {
      return false;
    }

    try {
      await this.installPrompt.prompt();
      const { outcome } = await this.installPrompt.userChoice;
      this.installPrompt = null;
      return outcome === 'accepted';
    } catch (error) {
      console.error('Install prompt failed:', error);
      return false;
    }
  }

  isInstallable(): boolean {
    return this.installPrompt !== null;
  }

  isInstalled(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches ||
           (window.navigator as any).standalone === true;
  }

  getNetworkStatus(): NetworkStatus {
    const status: NetworkStatus = {
      online: navigator.onLine
    };

    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      status.effectiveType = connection.effectiveType;
      status.downlink = connection.downlink;
      status.rtt = connection.rtt;
    }

    return status;
  }

  onNetworkStatusChange(callback: (status: NetworkStatus) => void): () => void {
    this.networkStatusCallbacks.push(callback);

    // Return unsubscribe function
    return () => {
      const index = this.networkStatusCallbacks.indexOf(callback);
      if (index > -1) {
        this.networkStatusCallbacks.splice(index, 1);
      }
    };
  }

  onInstallPrompt(callback: (prompt: PWABeforeInstallPromptEvent) => void): () => void {
    this.installPromptCallbacks.push(callback);

    // Return unsubscribe function
    return () => {
      const index = this.installPromptCallbacks.indexOf(callback);
      if (index > -1) {
        this.installPromptCallbacks.splice(index, 1);
      }
    };
  }

  async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return 'denied';
    }

    if (Notification.permission === 'default') {
      return await Notification.requestPermission();
    }

    return Notification.permission;
  }

  async sendNotification(title: string, options?: NotificationOptions): Promise<void> {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const defaultOptions: NotificationOptions = {
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      ...options
    };

    new Notification(title, defaultOptions);
  }

  // Background sync methods
  async registerBackgroundSync(tag: string, options?: BackgroundSyncOptions): Promise<void> {
    if (!this.serviceWorkerRegistration) return;

    try {
      await (this.serviceWorkerRegistration as any).sync.register(tag, options);
    } catch (error) {
      console.error('Failed to register background sync:', error);
    }
  }

  async registerPeriodicSync(tag: string, options: PeriodicSyncOptions): Promise<void> {
    if (!this.serviceWorkerRegistration) return;

    try {
      await (this.serviceWorkerRegistration as any).periodicSync.register(tag, options);
    } catch (error) {
      console.error('Failed to register periodic sync:', error);
    }
  }

  // Cache management
  async clearCache(): Promise<void> {
    if (!this.serviceWorkerRegistration) return;

    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames.map(cacheName => caches.delete(cacheName))
    );
  }

  async getCacheStats(): Promise<{ [key: string]: number }> {
    const stats: { [key: string]: number } = {};
    const cacheNames = await caches.keys();

    for (const cacheName of cacheNames) {
      const cache = await caches.open(cacheName);
      const keys = await cache.keys();
      stats[cacheName] = keys.length;
    }

    return stats;
  }
}

// Export singleton instance
export const pwaUtils = PWAUtils.getInstance();

// Utility functions for common PWA operations
export function isPWAInstalled(): boolean {
  return pwaUtils.isInstalled();
}

export function isPWAInstallable(): boolean {
  return pwaUtils.isInstallable();
}

export function isOnline(): boolean {
  return navigator.onLine;
}

export function getNetworkStatus(): NetworkStatus {
  return pwaUtils.getNetworkStatus();
}

// React hook for network status (if using React)
export function useNetworkStatus() {
  const [status, setStatus] = (React as any).useState(getNetworkStatus());

  (React as any).useEffect(() => {
    const unsubscribe = pwaUtils.onNetworkStatusChange(setStatus);
    return unsubscribe;
  }, []);

  return status;
}

// React hook for PWA install prompt
export function usePWAInstall() {
  const [installable, setInstallable] = React.useState(isPWAInstallable());
  const [installed, setInstalled] = React.useState(isPWAInstalled());

  React.useEffect(() => {
    const unsubscribe = pwaUtils.onInstallPrompt(() => {
      setInstallable(true);
    });

    const checkInstalled = () => {
      setInstalled(isPWAInstalled());
    };

    window.addEventListener('appinstalled', checkInstalled);
    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', checkInstalled);
    };
  }, []);

  const promptInstall = React.useCallback(async () => {
    const success = await pwaUtils.promptInstall();
    if (success) {
      setInstallable(false);
      setInstalled(true);
    }
    return success;
  }, []);

  return { installable, installed, promptInstall };
}

// Import React conditionally to avoid issues in non-React environments
let React: any = null;
try {
  React = require('react');
} catch {
  // React not available, hooks won't work but that's fine
}