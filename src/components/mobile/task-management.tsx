'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  CheckCircle,
  Clock,
  Play,
  Pause,
  AlertTriangle,
  Plus,
  Filter,
  Search,
  Calendar,
  User,
  MapPin
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

interface Task {
  id: string
  name: string
  description?: string
  status: 'TODO' | 'IN_PROGRESS' | 'COMPLETED'
  priority: 'low' | 'medium' | 'high'
  assignedTo?: string
  dueDate?: Date
  progress: number
  location?: string
  estimatedHours?: number
  actualHours?: number
  startTime?: Date
  endTime?: Date
}

interface TaskFilters {
  status: string
  priority: string
  assignedTo: string
}

export function TaskManagement() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([])
  const [filters, setFilters] = useState<TaskFilters>({
    status: 'all',
    priority: 'all',
    assignedTo: 'all'
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)

  useEffect(() => {
    // Simulate loading tasks
    const loadTasks = async () => {
      setTimeout(() => {
        const mockTasks: Task[] = [
          {
            id: '1',
            name: 'Foundation excavation',
            description: 'Excavate foundation for new building',
            status: 'IN_PROGRESS',
            priority: 'high',
            assignedTo: 'John Doe',
            dueDate: new Date('2025-09-25'),
            progress: 65,
            location: 'Site A - Building 1',
            estimatedHours: 40,
            actualHours: 26,
            startTime: new Date('2025-09-19T08:00:00')
          },
          {
            id: '2',
            name: 'Concrete pouring',
            description: 'Pour concrete for foundation',
            status: 'TODO',
            priority: 'high',
            assignedTo: 'Jane Smith',
            dueDate: new Date('2025-09-26'),
            progress: 0,
            location: 'Site A - Building 1',
            estimatedHours: 16,
            actualHours: 0
          },
          {
            id: '3',
            name: 'Electrical wiring',
            description: 'Install electrical wiring for first floor',
            status: 'COMPLETED',
            priority: 'medium',
            assignedTo: 'Mike Johnson',
            dueDate: new Date('2025-09-20'),
            progress: 100,
            location: 'Site B - Building 2',
            estimatedHours: 24,
            actualHours: 22,
            startTime: new Date('2025-09-18T09:00:00'),
            endTime: new Date('2025-09-20T17:00:00')
          },
          {
            id: '4',
            name: 'Plumbing installation',
            description: 'Install plumbing for bathrooms',
            status: 'TODO',
            priority: 'medium',
            assignedTo: 'Sarah Wilson',
            dueDate: new Date('2025-09-28'),
            progress: 0,
            location: 'Site B - Building 2',
            estimatedHours: 32,
            actualHours: 0
          }
        ]
        setTasks(mockTasks)
        setFilteredTasks(mockTasks)
        setIsLoading(false)
      }, 1000)
    }

    loadTasks()
  }, [])

  useEffect(() => {
    // Apply filters and search
    let filtered = tasks

    if (filters.status !== 'all') {
      filtered = filtered.filter(task => task.status === filters.status)
    }

    if (filters.priority !== 'all') {
      filtered = filtered.filter(task => task.priority === filters.priority)
    }

    if (filters.assignedTo !== 'all') {
      filtered = filtered.filter(task => task.assignedTo === filters.assignedTo)
    }

    if (searchQuery) {
      filtered = filtered.filter(task =>
        task.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.location?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    setFilteredTasks(filtered)
  }, [tasks, filters, searchQuery])

  const updateTaskStatus = (taskId: string, newStatus: Task['status']) => {
    setTasks(prev => prev.map(task => {
      if (task.id === taskId) {
        const updatedTask = { ...task, status: newStatus }

        if (newStatus === 'IN_PROGRESS' && !task.startTime) {
          updatedTask.startTime = new Date()
          setActiveTaskId(taskId)
        } else if (newStatus === 'COMPLETED' && !task.endTime) {
          updatedTask.endTime = new Date()
          setActiveTaskId(null)
        } else if (newStatus === 'TODO') {
          updatedTask.startTime = undefined
          updatedTask.endTime = undefined
          setActiveTaskId(null)
        }

        return updatedTask
      }
      return task
    }))
  }

  const updateTaskProgress = (taskId: string, progress: number) => {
    setTasks(prev => prev.map(task =>
      task.id === taskId ? { ...task, progress } : task
    ))
  }

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'COMPLETED': return 'bg-green-100 text-green-800'
      case 'IN_PROGRESS': return 'bg-blue-100 text-blue-800'
      case 'TODO': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'COMPLETED': return <CheckCircle className="h-4 w-4" />
      case 'IN_PROGRESS': return <Play className="h-4 w-4" />
      case 'TODO': return <Clock className="h-4 w-4" />
      default: return <Clock className="h-4 w-4" />
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-20 bg-gray-200 rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with filters */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Tasks</h2>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Task
        </Button>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto">
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>

            <select
              value={filters.priority}
              onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value }))}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Task List */}
      <div className="space-y-4">
        {filteredTasks.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-gray-500">No tasks found matching your criteria.</p>
            </CardContent>
          </Card>
        ) : (
          filteredTasks.map((task) => (
            <Card key={task.id} className={cn(
              "transition-all duration-200",
              activeTaskId === task.id && "ring-2 ring-blue-500"
            )}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {/* Task Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{task.name}</h3>
                      {task.description && (
                        <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Badge className={getStatusColor(task.status)}>
                        {getStatusIcon(task.status)}
                        <span className="ml-1 capitalize">{task.status.replace('_', ' ')}</span>
                      </Badge>
                      <Badge className={getPriorityColor(task.priority)}>
                        {task.priority}
                      </Badge>
                    </div>
                  </div>

                  {/* Task Details */}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {task.assignedTo && (
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-400" />
                        <span>{task.assignedTo}</span>
                      </div>
                    )}
                    {task.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span>{task.location}</span>
                      </div>
                    )}
                    {task.dueDate && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span>Due: {task.dueDate.toLocaleDateString()}</span>
                      </div>
                    )}
                    {task.estimatedHours && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-400" />
                        <span>{task.actualHours || 0}/{task.estimatedHours}h</span>
                      </div>
                    )}
                  </div>

                  {/* Progress */}
                  {task.status !== 'COMPLETED' && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Progress</span>
                        <span>{task.progress}%</span>
                      </div>
                      <Progress value={task.progress} className="h-2" />
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-2">
                    {task.status === 'TODO' && (
                      <Button
                        size="sm"
                        onClick={() => updateTaskStatus(task.id, 'IN_PROGRESS')}
                        className="flex-1"
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Start
                      </Button>
                    )}

                    {task.status === 'IN_PROGRESS' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateTaskStatus(task.id, 'TODO')}
                        >
                          <Pause className="h-4 w-4 mr-2" />
                          Pause
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            updateTaskProgress(task.id, 100)
                            updateTaskStatus(task.id, 'COMPLETED')
                          }}
                          className="flex-1"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Complete
                        </Button>
                      </>
                    )}

                    {task.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateTaskStatus(task.id, 'TODO')}
                        className="w-full"
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Active Task Timer */}
      {activeTaskId && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
              <div>
                <p className="font-semibold text-blue-900">Active Task</p>
                <p className="text-sm text-blue-700">
                  {tasks.find(t => t.id === activeTaskId)?.name}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}