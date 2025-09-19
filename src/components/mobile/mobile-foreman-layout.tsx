'use client'

import { ReactNode } from 'react'
import { BottomNavigation } from '@/components/ui/bottom-navigation'
import { NetworkStatusIndicator } from '@/components/network-status'
import { PWAInstall } from '@/components/pwa-install'
import { cn } from '@/lib/utils'

interface MobileForemanLayoutProps {
  children: ReactNode
  className?: string
  showNetworkStatus?: boolean
  showPWAInstall?: boolean
}

export function MobileForemanLayout({
  children,
  className,
  showNetworkStatus = true,
  showPWAInstall = true
}: MobileForemanLayoutProps) {
  return (
    <div className={cn(
      'min-h-screen bg-gray-50',
      'pb-20', // Space for bottom navigation
      className
    )}>
      {/* Header with network status and PWA install */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold text-gray-900">
              Foreman
            </h1>
            {showNetworkStatus && <NetworkStatusIndicator />}
          </div>
          {showPWAInstall && <PWAInstall />}
        </div>
      </div>

      {/* Main content area */}
      <main className="flex-1 px-4 py-4">
        {children}
      </main>

      {/* Bottom navigation */}
      <BottomNavigation />
    </div>
  )
}