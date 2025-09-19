/**
 * Offline queue management for API requests
 * Handles queuing requests when offline and processing them when back online
 */

import { syncManager } from './background-sync';

export interface QueuedRequest {
  id: string;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
  priority: 'low' | 'normal' | 'high';
  dependsOn?: string[]; // IDs of requests this depends on
  onSuccess?: (response: any) => void;
  onError?: (error: any) => void;
}

export interface QueueStats {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
}

export class OfflineQueue {
  private queue: QueuedRequest[] = [];
  private processing = false;
  private readonly maxRetries = 3;
  private readonly maxConcurrent = 3;
  private readonly storageKey = 'construction_saas_offline_queue';

  constructor() {
    this.loadFromStorage();
    this.setupNetworkListeners();
  }

  // Add request to queue
  async add(request: Omit<QueuedRequest, 'id' | 'timestamp' | 'retryCount' | 'maxRetries'>): Promise<string> {
    const queuedRequest: QueuedRequest = {
      id: this.generateId(),
      timestamp: Date.now(),
      retryCount: 0,
      maxRetries: this.maxRetries,
      ...request
    };

    this.queue.push(queuedRequest);
    this.saveToStorage();

    // Try to process immediately if online
    if (navigator.onLine) {
      this.processQueue();
    }

    return queuedRequest.id;
  }

  // Process the queue
  async processQueue(): Promise<void> {
    if (this.processing || !navigator.onLine) return;

    this.processing = true;

    try {
      // Sort by priority and timestamp
      this.queue.sort((a, b) => {
        const priorityOrder = { high: 3, normal: 2, low: 1 };
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
        return a.timestamp - b.timestamp;
      });

      const pendingRequests = this.queue.filter(req => req.retryCount < req.maxRetries);
      const batches = this.createBatches(pendingRequests);

      for (const batch of batches) {
        await Promise.allSettled(
          batch.map(request => this.processRequest(request))
        );
      }
    } finally {
      this.processing = false;
      this.saveToStorage();
    }
  }

  // Process individual request
  private async processRequest(request: QueuedRequest): Promise<void> {
    try {
      // Check dependencies
      if (request.dependsOn && request.dependsOn.length > 0) {
        const dependenciesMet = request.dependsOn.every(depId =>
          !this.queue.some(req => req.id === depId)
        );
        if (!dependenciesMet) {
          return; // Skip this request until dependencies are met
        }
      }

      const response = await fetch(request.url, {
        method: request.method,
        headers: {
          'Content-Type': 'application/json',
          ...request.headers
        },
        body: request.body ? JSON.stringify(request.body) : undefined
      });

      if (response.ok) {
        // Success - remove from queue
        this.removeRequest(request.id);
        if (request.onSuccess) {
          try {
            const data = await response.json();
            request.onSuccess(data);
          } catch {
            request.onSuccess(response);
          }
        }
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error(`Failed to process request ${request.id}:`, error);
      request.retryCount++;

      if (request.retryCount >= request.maxRetries) {
        // Max retries reached - remove from queue
        this.removeRequest(request.id);
        if (request.onError) {
          request.onError(error);
        }
      } else {
        // Update retry count in storage
        this.saveToStorage();
      }
    }
  }

  // Create batches for concurrent processing
  private createBatches(requests: QueuedRequest[]): QueuedRequest[][] {
    const batches: QueuedRequest[][] = [];
    const highPriority = requests.filter(req => req.priority === 'high');
    const normalPriority = requests.filter(req => req.priority === 'normal');
    const lowPriority = requests.filter(req => req.priority === 'low');

    // Process high priority first
    for (let i = 0; i < highPriority.length; i += this.maxConcurrent) {
      batches.push(highPriority.slice(i, i + this.maxConcurrent));
    }

    // Then normal priority
    for (let i = 0; i < normalPriority.length; i += this.maxConcurrent) {
      batches.push(normalPriority.slice(i, i + this.maxConcurrent));
    }

    // Finally low priority
    for (let i = 0; i < lowPriority.length; i += this.maxConcurrent) {
      batches.push(lowPriority.slice(i, i + this.maxConcurrent));
    }

    return batches;
  }

  // Remove request from queue
  private removeRequest(id: string): void {
    this.queue = this.queue.filter(req => req.id !== id);
  }

  // Get queue statistics
  getStats(): QueueStats {
    const total = this.queue.length;
    const pending = this.queue.filter(req => req.retryCount === 0).length;
    const processing = this.processing ? Math.min(this.maxConcurrent, this.queue.length) : 0;
    const completed = 0; // We don't track completed requests
    const failed = this.queue.filter(req => req.retryCount >= req.maxRetries).length;

    return { total, pending, processing, completed, failed };
  }

  // Clear queue
  clearQueue(): void {
    this.queue = [];
    this.saveToStorage();
  }

  // Clear failed requests
  clearFailedRequests(): void {
    this.queue = this.queue.filter(req => req.retryCount < req.maxRetries);
    this.saveToStorage();
  }

  // Get all queued requests
  getQueuedRequests(): QueuedRequest[] {
    return [...this.queue];
  }

  // Setup network listeners
  private setupNetworkListeners(): void {
    window.addEventListener('online', () => {
      console.log('Network restored, processing offline queue...');
      this.processQueue();
    });
  }

  // Storage methods
  private saveToStorage(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.queue));
    } catch (error) {
      console.error('Failed to save queue to storage:', error);
    }
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        this.queue = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load queue from storage:', error);
      this.queue = [];
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Singleton instance
let offlineQueueInstance: OfflineQueue | null = null;

export function getOfflineQueue(): OfflineQueue {
  if (!offlineQueueInstance) {
    offlineQueueInstance = new OfflineQueue();
  }
  return offlineQueueInstance;
}

// Utility functions for common operations
export async function queueApiRequest(
  url: string,
  method: string = 'GET',
  body?: any,
  options?: {
    priority?: 'low' | 'normal' | 'high';
    headers?: Record<string, string>;
    dependsOn?: string[];
    onSuccess?: (response: any) => void;
    onError?: (error: any) => void;
  }
): Promise<string> {
  const queue = getOfflineQueue();

  return queue.add({
    url,
    method,
    body,
    priority: options?.priority || 'normal',
    headers: options?.headers,
    dependsOn: options?.dependsOn,
    onSuccess: options?.onSuccess,
    onError: options?.onError
  });
}

// Enhanced fetch that automatically queues when offline
export async function offlineAwareFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  if (!navigator.onLine) {
    // Queue the request
    const requestId = await queueApiRequest(url, options.method || 'GET', options.body, {
      headers: options.headers as Record<string, string>,
      priority: 'normal'
    });

    // Return a promise that resolves when the request is processed
    return new Promise((resolve, reject) => {
      // This is a simplified version - in practice you'd want to track the request
      // and resolve/reject when it's processed
      reject(new Error('Request queued for offline processing'));
    });
  }

  // Online - make the request normally
  return fetch(url, options);
}