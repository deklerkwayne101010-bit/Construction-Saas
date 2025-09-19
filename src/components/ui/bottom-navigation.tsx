'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from './button'
import {
  Home,
  ClipboardList,
  Calendar,
  Package,
  Receipt,
  User,
  Camera
} from 'lucide-react'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
}

const navItems: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/foreman',
    icon: Home
  },
  {
    label: 'Inspection',
    href: '/foreman/inspection',
    icon: Camera
  },
  {
    label: 'Tasks',
    href: '/foreman/tasks',
    icon: ClipboardList
  },
  {
    label: 'Schedule',
    href: '/foreman/schedule',
    icon: Calendar
  },
  {
    label: 'Materials',
    href: '/foreman/materials',
    icon: Package
  }
]

interface BottomNavigationProps {
  className?: string
}

export function BottomNavigation({ className }: BottomNavigationProps) {
  const pathname = usePathname()
  const router = useRouter()

  const handleNavigation = (href: string) => {
    router.push(href)
  }

  return (
    <div className={cn(
      'fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200',
      'safe-area-inset-bottom', // iOS safe area
      className
    )}>
      <div className="flex items-center justify-around px-2 py-2">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href ||
            (item.href !== '/foreman' && pathname.startsWith(item.href))

          return (
            <Button
              key={item.href}
              variant="ghost"
              size="sm"
              className={cn(
                'flex flex-col items-center justify-center gap-1 h-16 w-16',
                'rounded-lg transition-colors duration-200',
                'active:scale-95', // Touch feedback
                isActive
                  ? 'text-blue-600 bg-blue-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              )}
              onClick={() => handleNavigation(item.href)}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium truncate max-w-full">
                {item.label}
              </span>
            </Button>
          )
        })}
      </div>
    </div>
  )
}