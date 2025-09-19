import { prisma } from './prisma'

export interface ScheduleConflict {
  type: 'crew_overlap' | 'equipment_overlap' | 'time_overlap' | 'resource_unavailable'
  message: string
  severity: 'warning' | 'error'
  conflictingItems: any[]
}

/**
 * Check for scheduling conflicts
 */
export async function checkScheduleConflicts(
  scheduleId: number | null,
  newSchedule?: { project_id: number; start_date: Date; end_date: Date }
): Promise<ScheduleConflict[]> {
  const conflicts: ScheduleConflict[] = []

  try {
    let scheduleData

    if (scheduleId) {
      // Check existing schedule
      const schedule = await prisma.schedule.findUnique({
        where: { id: scheduleId },
        include: {
          tasks: {
            include: {
              task_assignments: { include: { user: true } },
              task_equipment: { include: { equipment: true } }
            }
          }
        }
      })

      if (!schedule) return conflicts
      scheduleData = schedule
    } else if (newSchedule) {
      // Check new schedule data
      scheduleData = newSchedule
    } else {
      return conflicts
    }

    // Check for crew availability conflicts
    const crewConflicts = await checkCrewAvailability(scheduleData, scheduleId)
    conflicts.push(...crewConflicts)

    // Check for equipment availability conflicts
    const equipmentConflicts = await checkEquipmentAvailability(scheduleData, scheduleId)
    conflicts.push(...equipmentConflicts)

    // Check for time overlaps with other schedules
    const timeConflicts = await checkTimeConflicts(scheduleData, scheduleId)
    conflicts.push(...timeConflicts)

  } catch (error) {
    console.error('Error checking schedule conflicts:', error)
  }

  return conflicts
}

/**
 * Check crew availability for schedule
 */
async function checkCrewAvailability(
  scheduleData: any,
  excludeScheduleId?: number | null
): Promise<ScheduleConflict[]> {
  const conflicts: ScheduleConflict[] = []

  try {
    const tasks = scheduleData.tasks || []

    for (const task of tasks) {
      if (!task.start_date || !task.end_date) continue

      const assignedUsers = task.task_assignments?.map((ta: any) => ta.user_id) || []

      for (const userId of assignedUsers) {
        // Check if user is assigned to other tasks in overlapping time periods
        const overlappingTasks = await prisma.task.findMany({
          where: {
            OR: [
              {
                start_date: { lte: task.end_date },
                end_date: { gte: task.start_date }
              }
            ],
            task_assignments: {
              some: { user_id: userId, is_active: true }
            },
            schedule_id: { not: excludeScheduleId || undefined }
          },
          include: {
            schedule: { select: { name: true, project: { select: { name: true } } } },
            task_assignments: { where: { user_id: userId }, include: { user: { select: { name: true } } } }
          }
        })

        if (overlappingTasks.length > 0) {
          conflicts.push({
            type: 'crew_overlap',
            message: `Crew member ${overlappingTasks[0].task_assignments[0].user.name} is already assigned to task "${overlappingTasks[0].name}" in schedule "${overlappingTasks[0].schedule.name}"`,
            severity: 'error',
            conflictingItems: overlappingTasks
          })
        }
      }
    }
  } catch (error) {
    console.error('Error checking crew availability:', error)
  }

  return conflicts
}

/**
 * Check equipment availability for schedule
 */
async function checkEquipmentAvailability(
  scheduleData: any,
  excludeScheduleId?: number | null
): Promise<ScheduleConflict[]> {
  const conflicts: ScheduleConflict[] = []

  try {
    const tasks = scheduleData.tasks || []

    for (const task of tasks) {
      if (!task.start_date || !task.end_date) continue

      const assignedEquipment = task.task_equipment || []

      for (const equipmentAssignment of assignedEquipment) {
        const equipmentId = equipmentAssignment.equipment_id

        // Check if equipment is assigned to other tasks in overlapping time periods
        const overlappingTasks = await prisma.task.findMany({
          where: {
            OR: [
              {
                start_date: { lte: task.end_date },
                end_date: { gte: task.start_date }
              }
            ],
            task_equipment: {
              some: { equipment_id: equipmentId }
            },
            schedule_id: { not: excludeScheduleId || undefined }
          },
          include: {
            schedule: { select: { name: true, project: { select: { name: true } } } },
            task_equipment: {
              where: { equipment_id: equipmentId },
              include: { equipment: { select: { name: true } } }
            }
          }
        })

        if (overlappingTasks.length > 0) {
          conflicts.push({
            type: 'equipment_overlap',
            message: `Equipment "${overlappingTasks[0].task_equipment[0].equipment.name}" is already assigned to task "${overlappingTasks[0].name}" in schedule "${overlappingTasks[0].schedule.name}"`,
            severity: 'error',
            conflictingItems: overlappingTasks
          })
        }

        // Check equipment availability status
        const equipment = await prisma.equipment.findUnique({
          where: { id: equipmentId }
        })

        if (equipment && equipment.status !== 'AVAILABLE') {
          conflicts.push({
            type: 'resource_unavailable',
            message: `Equipment "${equipment.name}" is currently ${equipment.status.toLowerCase()}`,
            severity: equipment.status === 'OUT_OF_SERVICE' ? 'error' : 'warning',
            conflictingItems: [equipment]
          })
        }
      }
    }
  } catch (error) {
    console.error('Error checking equipment availability:', error)
  }

  return conflicts
}

/**
 * Check for time conflicts with other schedules
 */
async function checkTimeConflicts(
  scheduleData: any,
  excludeScheduleId?: number | null
): Promise<ScheduleConflict[]> {
  const conflicts: ScheduleConflict[] = []

  try {
    const startDate = scheduleData.start_date
    const endDate = scheduleData.end_date
    const projectId = scheduleData.project_id

    // Check for overlapping schedules for the same project
    const overlappingSchedules = await prisma.schedule.findMany({
      where: {
        project_id: projectId,
        OR: [
          {
            start_date: { lte: endDate },
            end_date: { gte: startDate }
          }
        ],
        id: { not: excludeScheduleId || undefined }
      },
      select: {
        id: true,
        name: true,
        start_date: true,
        end_date: true
      }
    })

    if (overlappingSchedules.length > 0) {
      conflicts.push({
        type: 'time_overlap',
        message: `Schedule overlaps with existing schedule(s): ${overlappingSchedules.map(s => s.name).join(', ')}`,
        severity: 'warning',
        conflictingItems: overlappingSchedules
      })
    }
  } catch (error) {
    console.error('Error checking time conflicts:', error)
  }

  return conflicts
}

/**
 * Calculate schedule progress and metrics
 */
export async function calculateScheduleProgress(scheduleId: number) {
  try {
    const tasks = await prisma.task.findMany({
      where: { schedule_id: scheduleId },
      include: {
        timesheets: { select: { hours: true } }
      }
    })

    const totalTasks = tasks.length
    const completedTasks = tasks.filter(task => task.status === 'COMPLETED').length
    const inProgressTasks = tasks.filter(task => task.status === 'IN_PROGRESS').length

    const totalEstimatedHours = tasks.reduce((sum, task) => sum + (task.estimated_hours || 0), 0)
    const totalActualHours = tasks.reduce((sum, task) =>
      sum + task.timesheets.reduce((taskSum, timesheet) => taskSum + timesheet.hours, 0), 0
    )

    const overallProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      pendingTasks: totalTasks - completedTasks - inProgressTasks,
      overallProgress: Math.round(overallProgress),
      totalEstimatedHours,
      totalActualHours,
      efficiency: totalEstimatedHours > 0 ? (totalActualHours / totalEstimatedHours) * 100 : 0
    }
  } catch (error) {
    console.error('Error calculating schedule progress:', error)
    return null
  }
}

/**
 * Get crew availability for a date range
 */
export async function getCrewAvailability(
  companyId: number,
  startDate: Date,
  endDate: Date,
  excludeScheduleId?: number
) {
  try {
    const users = await prisma.user.findMany({
      where: { company_id: companyId },
      select: {
        id: true,
        name: true,
        role: true,
        task_assignments: {
          where: {
            task: {
              schedule_id: { not: excludeScheduleId },
              OR: [
                { start_date: { lte: endDate }, end_date: { gte: startDate } }
              ]
            },
            is_active: true
          },
          include: {
            task: {
              select: {
                id: true,
                name: true,
                start_date: true,
                end_date: true,
                schedule: { select: { name: true } }
              }
            }
          }
        }
      }
    })

    return users.map(user => ({
      id: user.id,
      name: user.name,
      role: user.role,
      availability: user.task_assignments.length === 0 ? 'available' : 'busy',
      currentAssignments: user.task_assignments
    }))
  } catch (error) {
    console.error('Error getting crew availability:', error)
    return []
  }
}

/**
 * Get equipment availability for a date range
 */
export async function getEquipmentAvailability(
  companyId: number,
  startDate: Date,
  endDate: Date,
  excludeScheduleId?: number
) {
  try {
    const equipment = await prisma.equipment.findMany({
      where: { company_id: companyId },
      select: {
        id: true,
        name: true,
        equipment_type: true,
        status: true,
        task_equipment: {
          where: {
            task: {
              schedule_id: { not: excludeScheduleId },
              OR: [
                { start_date: { lte: endDate }, end_date: { gte: startDate } }
              ]
            }
          },
          include: {
            task: {
              select: {
                id: true,
                name: true,
                start_date: true,
                end_date: true,
                schedule: { select: { name: true } }
              }
            }
          }
        }
      }
    })

    return equipment.map(item => ({
      id: item.id,
      name: item.name,
      type: item.equipment_type,
      status: item.status,
      availability: item.status === 'AVAILABLE' && item.task_equipment.length === 0 ? 'available' : 'busy',
      currentAssignments: item.task_equipment
    }))
  } catch (error) {
    console.error('Error getting equipment availability:', error)
    return []
  }
}