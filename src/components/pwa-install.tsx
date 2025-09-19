'use client';

import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, CheckCircle } from 'lucide-react';
import { pwaUtils } from '@/lib/pwa-utils';

interface PWAInstallProps {
  className?: string;
  variant?: 'banner' | 'modal' | 'button';
  autoShow?: boolean;
  showDelay?: number;
}

export function PWAInstall({ className = '', variant = 'banner', autoShow = true, showDelay = 3000 }: PWAInstallProps) {
  const [showPrompt, setShowPrompt] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (pwaUtils.isInstalled()) {
      setInstalled(true);
      return;
    }

    // Check if previously dismissed
    const dismissedTime = localStorage.getItem('pwa_install_dismissed');
    if (dismissedTime) {
      const daysSinceDismissed = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24);
      if (daysSinceDismissed < 7) { // Don't show again for 7 days
        return;
      }
    }

    if (autoShow) {
      const timer = setTimeout(() => {
        if (pwaUtils.isInstallable()) {
          setShowPrompt(true);
        }
      }, showDelay);

      return () => clearTimeout(timer);
    }

    // Listen for install prompt availability
    const unsubscribe = pwaUtils.onInstallPrompt(() => {
      if (!dismissed && !installed) {
        setShowPrompt(true);
      }
    });

    return unsubscribe;
  }, [autoShow, showDelay, dismissed, installed]);

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const success = await pwaUtils.promptInstall();
      if (success) {
        setInstalled(true);
        setShowPrompt(false);
      }
    } catch (error) {
      console.error('Install failed:', error);
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem('pwa_install_dismissed', Date.now().toString());
  };

  if (installed || !showPrompt) return null;

  if (variant === 'modal') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Smartphone className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Install Construction SaaS</h3>
                  <p className="text-sm text-gray-600">Get the full app experience</p>
                </div>
              </div>
              <button
                onClick={handleDismiss}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-3 text-sm">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Work offline with full functionality</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Receive push notifications</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Quick access from home screen</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Automatic data synchronization</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleDismiss}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Not now
              </button>
              <button
                onClick={handleInstall}
                disabled={installing}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {installing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Installing...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Install App
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'button') {
    return (
      <button
        onClick={handleInstall}
        disabled={installing}
        className={`inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${className}`}
      >
        {installing ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            Installing...
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            Install App
          </>
        )}
      </button>
    );
  }

  // Default banner variant
  return (
    <div className={`bg-blue-600 text-white p-4 ${className}`}>
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <Smartphone className="w-5 h-5" />
          <div>
            <p className="font-medium">Install Construction SaaS</p>
            <p className="text-sm text-blue-100">Get offline access and push notifications</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDismiss}
            className="text-blue-200 hover:text-white px-3 py-1 text-sm"
          >
            Not now
          </button>
          <button
            onClick={handleInstall}
            disabled={installing}
            className="bg-white text-blue-600 px-4 py-1 rounded-md hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-2"
          >
            {installing ? (
              <>
                <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                Installing...
              </>
            ) : (
              <>
                <Download className="w-3 h-3" />
                Install
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// Hook for programmatic control
export function usePWAInstall() {
  const [installable, setInstallable] = useState(pwaUtils.isInstallable());
  const [installed, setInstalled] = useState(pwaUtils.isInstalled());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const unsubscribe = pwaUtils.onInstallPrompt(() => {
      setInstallable(true);
    });

    const checkInstalled = () => {
      setInstalled(pwaUtils.isInstalled());
    };

    window.addEventListener('appinstalled', checkInstalled);
    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', checkInstalled);
    };
  }, []);

  const promptInstall = async () => {
    setInstalling(true);
    try {
      const success = await pwaUtils.promptInstall();
      if (success) {
        setInstallable(false);
        setInstalled(true);
      }
      return success;
    } finally {
      setInstalling(false);
    }
  };

  return { installable, installed, installing, promptInstall };
}