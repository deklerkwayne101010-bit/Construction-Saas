'use client';

import React, { useState, useEffect } from 'react';
import { NetworkStatus, pwaUtils } from '@/lib/pwa-utils';
import { Wifi, WifiOff, AlertTriangle, CheckCircle } from 'lucide-react';

interface NetworkStatusIndicatorProps {
  className?: string;
  showDetails?: boolean;
}

export function NetworkStatusIndicator({ className = '', showDetails = false }: NetworkStatusIndicatorProps) {
  const [status, setStatus] = useState<NetworkStatus>(pwaUtils.getNetworkStatus());
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    const unsubscribe = pwaUtils.onNetworkStatusChange(setStatus);
    return unsubscribe;
  }, []);

  const getStatusColor = () => {
    if (!status.online) return 'text-red-600 bg-red-50 border-red-200';
    if (status.effectiveType === 'slow-2g' || status.effectiveType === '2g') return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-green-600 bg-green-50 border-green-200';
  };

  const getStatusIcon = () => {
    if (!status.online) return <WifiOff className="w-4 h-4" />;
    if (status.effectiveType === 'slow-2g' || status.effectiveType === '2g') return <AlertTriangle className="w-4 h-4" />;
    return <Wifi className="w-4 h-4" />;
  };

  const getStatusText = () => {
    if (!status.online) return 'Offline';
    if (status.effectiveType === 'slow-2g') return 'Slow Connection';
    if (status.effectiveType === '2g') return '2G Connection';
    if (status.effectiveType === '3g') return '3G Connection';
    if (status.effectiveType === '4g') return '4G Connection';
    return 'Online';
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    // Force a network check
    setTimeout(() => {
      setIsRetrying(false);
      // Trigger a network status update
      pwaUtils.getNetworkStatus();
    }, 2000);
  };

  if (!showDetails) {
    return (
      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-sm ${getStatusColor()} ${className}`}>
        {getStatusIcon()}
        <span className="font-medium">{getStatusText()}</span>
      </div>
    );
  }

  return (
    <div className={`bg-white border rounded-lg p-4 shadow-sm ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900">Network Status</h3>
        <div className={`inline-flex items-center gap-2 px-2 py-1 rounded-full border text-xs ${getStatusColor()}`}>
          {getStatusIcon()}
          <span className="font-medium">{getStatusText()}</span>
        </div>
      </div>

      <div className="space-y-2 text-sm text-gray-600">
        <div className="flex justify-between">
          <span>Connection:</span>
          <span className={`font-medium ${status.online ? 'text-green-600' : 'text-red-600'}`}>
            {status.online ? 'Online' : 'Offline'}
          </span>
        </div>

        {status.effectiveType && (
          <div className="flex justify-between">
            <span>Type:</span>
            <span className="font-medium">{status.effectiveType.toUpperCase()}</span>
          </div>
        )}

        {status.downlink && (
          <div className="flex justify-between">
            <span>Speed:</span>
            <span className="font-medium">{status.downlink} Mbps</span>
          </div>
        )}

        {status.rtt && (
          <div className="flex justify-between">
            <span>Latency:</span>
            <span className="font-medium">{status.rtt}ms</span>
          </div>
        )}
      </div>

      {!status.online && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isRetrying ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Checking...
              </>
            ) : (
              <>
                <Wifi className="w-4 h-4" />
                Retry Connection
              </>
            )}
          </button>
        </div>
      )}

      {status.online && status.effectiveType === 'slow-2g' && (
        <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-md">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-yellow-800">
              <p className="font-medium">Slow connection detected</p>
              <p>Some features may be slower than usual. Large file uploads are not recommended.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Compact version for headers/toolbars
export function NetworkStatusBadge({ className = '' }: { className?: string }) {
  return <NetworkStatusIndicator className={className} />;
}

// Full status card
export function NetworkStatusCard({ className = '' }: { className?: string }) {
  return <NetworkStatusIndicator className={className} showDetails={true} />;
}

// Hook for programmatic access
export function useNetworkStatus() {
  const [status, setStatus] = useState<NetworkStatus>(pwaUtils.getNetworkStatus());

  useEffect(() => {
    const unsubscribe = pwaUtils.onNetworkStatusChange(setStatus);
    return unsubscribe;
  }, []);

  return status;
}