'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  CheckCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
  Users,
  Calendar,
  DollarSign,
  Camera,
  MapPin,
  Timer
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface KPIMetric {
  label: string
  value: string | number
  change?: number
  changeLabel?: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}

interface TaskSummary {
  total: number
  completed: number
  inProgress: number
  overdue: number
}

interface DashboardData {
  tasks: TaskSummary
  inspections: {
    scheduled: number
    completed: number
    overdue: number
  }
  timesheets: {
    today: number
    week: number
  }
  expenses: {
    pending: number
    approved: number
  }
}

export function ForemanDashboard() {
  const [data, setData] = useState<DashboardData>({
    tasks: { total: 0, completed: 0, inProgress: 0, overdue: 0 },
    inspections: { scheduled: 0, completed: 0, overdue: 0 },
    timesheets: { today: 0, week: 0 },
    expenses: { pending: 0, approved: 0 }
  })

  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Simulate loading dashboard data
    const loadDashboardData = async () => {
      try {
        // In a real app, this would fetch from API
        setTimeout(() => {
          setData({
            tasks: { total: 24, completed: 18, inProgress: 4, overdue: 2 },
            inspections: { scheduled: 8, completed: 5, overdue: 1 },
            timesheets: { today: 8.5, week: 42.5 },
            expenses: { pending: 3, approved: 12 }
          })
          setIsLoading(false)
        }, 1000)
      } catch (error) {
        console.error('Failed to load dashboard data:', error)
        setIsLoading(false)
      }
    }

    loadDashboardData()
  }, [])

  const kpiMetrics: KPIMetric[] = [
    {
      label: 'Tasks Completed',
      value: data.tasks.completed,
      change: 12,
      changeLabel: 'vs last week',
      icon: CheckCircle,
      color: 'text-green-600'
    },
    {
      label: 'Hours Today',
      value: `${data.timesheets.today}h`,
      change: 0.5,
      changeLabel: 'vs yesterday',
      icon: Timer,
      color: 'text-blue-600'
    },
    {
      label: 'Inspections Due',
      value: data.inspections.scheduled,
      change: -2,
      changeLabel: 'vs last week',
      icon: Camera,
      color: 'text-orange-600'
    },
    {
      label: 'Team Members',
      value: 6,
      icon: Users,
      color: 'text-purple-600'
    }
  ]

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-16 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="animate-pulse">
          <CardContent className="p-4">
            <div className="h-32 bg-gray-200 rounded"></div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-2">Good morning, Foreman!</h2>
        <p className="text-blue-100">Here's your daily overview</p>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 gap-4">
        {kpiMetrics.map((metric, index) => {
          const Icon = metric.icon
          return (
            <Card key={index} className="relative overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <Icon className={cn("h-5 w-5", metric.color)} />
                  {metric.change && (
                    <Badge
                      variant={metric.change > 0 ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {metric.change > 0 ? '+' : ''}{metric.change}
                    </Badge>
                  )}
                </div>
                <div className="text-2xl font-bold mb-1">{metric.value}</div>
                <div className="text-sm text-gray-600">{metric.label}</div>
                {metric.changeLabel && (
                  <div className="text-xs text-gray-500 mt-1">{metric.changeLabel}</div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button className="w-full justify-start" variant="outline">
            <Camera className="h-4 w-4 mr-3" />
            Start Inspection
          </Button>
          <Button className="w-full justify-start" variant="outline">
            <Clock className="h-4 w-4 mr-3" />
            Clock In/Out
          </Button>
          <Button className="w-full justify-start" variant="outline">
            <MapPin className="h-4 w-4 mr-3" />
            Update Location
          </Button>
          <Button className="w-full justify-start" variant="outline">
            <DollarSign className="h-4 w-4 mr-3" />
            Add Expense
          </Button>
        </CardContent>
      </Card>

      {/* Task Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Today's Tasks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Total Tasks</span>
              <span className="font-semibold">{data.tasks.total}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Completed</span>
              <Badge className="bg-green-100 text-green-800">{data.tasks.completed}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">In Progress</span>
              <Badge className="bg-blue-100 text-blue-800">{data.tasks.inProgress}</Badge>
            </div>
            {data.tasks.overdue > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Overdue</span>
                <Badge className="bg-red-100 text-red-800">{data.tasks.overdue}</Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Alerts & Notifications */}
      {data.tasks.overdue > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900">Overdue Tasks</h3>
                <p className="text-sm text-red-700 mt-1">
                  You have {data.tasks.overdue} overdue tasks that need attention.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}