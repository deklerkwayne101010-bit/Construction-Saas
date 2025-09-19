/**
 * Notification service for construction inspections
 */

import { PrismaClient } from '@prisma/client'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'

const prisma = new PrismaClient()

export interface NotificationTrigger {
  type: 'inspection_completed' | 'critical_finding' | 'high_finding' | 'inspection_scheduled' | 'inspection_overdue'
  inspectionId: number
  projectId: number
  companyId: number
  metadata?: Record<string, any>
}

export interface NotificationRecipient {
  userId: number
  email?: string
  role: string
}

/**
 * Trigger notifications based on inspection events
 */
export async function triggerInspectionNotification(trigger: NotificationTrigger): Promise<void> {
  try {
    const recipients = await getNotificationRecipients(trigger)

    for (const recipient of recipients) {
      await createNotification(trigger, recipient)
    }

    // Send email notifications if configured
    await sendEmailNotifications(trigger, recipients)

  } catch (error) {
    console.error('Failed to trigger inspection notification:', error)
  }
}

/**
 * Get recipients for inspection notifications
 */
async function getNotificationRecipients(trigger: NotificationTrigger): Promise<NotificationRecipient[]> {
  const recipients: NotificationRecipient[] = []

  try {
    // Get all estimators and managers for the company
    const users = await prisma.user.findMany({
      where: {
        company_id: trigger.companyId,
        role: {
          in: ['ESTIMATOR', 'MANAGER', 'OWNER']
        }
      },
      select: {
        id: true,
        email: true,
        role: true
      }
    })

    recipients.push(...users.map((user: any) => ({
      userId: user.id,
      email: user.email || undefined,
      role: user.role
    })))

    // For critical findings, also notify project-specific users
    if (trigger.type === 'critical_finding') {
      const projectUsers = await prisma.user.findMany({
        where: {
          company_id: trigger.companyId,
          role: {
            in: ['FOREMAN', 'CREW']
          }
        },
        select: {
          id: true,
          email: true,
          role: true
        }
      })

      recipients.push(...projectUsers.map((user: any) => ({
        userId: user.id,
        email: user.email || undefined,
        role: user.role
      })))
    }

  } catch (error) {
    console.error('Failed to get notification recipients:', error)
  }

  return recipients
}

/**
 * Create in-app notification
 */
async function createNotification(trigger: NotificationTrigger, recipient: NotificationRecipient): Promise<void> {
  try {
    const notificationData = getNotificationData(trigger)

    await prisma.notification.create({
      data: {
        company_id: trigger.companyId,
        user_id: recipient.userId,
        type: 'EMAIL', // Using EMAIL type for inspection notifications
        title: notificationData.title,
        message: notificationData.message,
        read: false
      }
    })

  } catch (error) {
    console.error('Failed to create notification:', error)
  }
}

/**
 * Send email notifications
 */
async function sendEmailNotifications(trigger: NotificationTrigger, recipients: NotificationRecipient[]): Promise<void> {
  try {
    // This would integrate with an email service like SendGrid, Mailgun, etc.
    // For now, we'll log the email that would be sent

    const notificationData = getNotificationData(trigger)
    const emailRecipients = recipients.filter(r => r.email)

    if (emailRecipients.length > 0) {
      console.log('Sending email notifications:', {
        to: emailRecipients.map(r => r.email),
        subject: notificationData.title,
        body: notificationData.message,
        trigger: trigger
      })

      // TODO: Integrate with actual email service
      // await sendEmail({
      //   to: emailRecipients.map(r => r.email!),
      //   subject: notificationData.title,
      //   html: generateEmailHTML(notificationData)
      // })
    }

  } catch (error) {
    console.error('Failed to send email notifications:', error)
  }
}

/**
 * Get notification data based on trigger type
 */
function getNotificationData(trigger: NotificationTrigger): { title: string; message: string } {
  switch (trigger.type) {
    case 'inspection_completed':
      return {
        title: 'Inspection Completed',
        message: `Inspection #${trigger.inspectionId} has been completed and is ready for review.`
      }

    case 'critical_finding':
      return {
        title: 'Critical Finding Identified',
        message: `A critical issue has been identified in inspection #${trigger.inspectionId}. Immediate attention required.`
      }

    case 'high_finding':
      return {
        title: 'High Priority Finding',
        message: `A high priority issue has been identified in inspection #${trigger.inspectionId}. Please review promptly.`
      }

    case 'inspection_scheduled':
      return {
        title: 'Inspection Scheduled',
        message: `A new inspection #${trigger.inspectionId} has been scheduled for your project.`
      }

    case 'inspection_overdue':
      return {
        title: 'Inspection Overdue',
        message: `Inspection #${trigger.inspectionId} is overdue and requires immediate attention.`
      }

    default:
      return {
        title: 'Inspection Update',
        message: `There has been an update to inspection #${trigger.inspectionId}.`
      }
  }
}

/**
 * Trigger notification when inspection is completed
 */
export async function notifyInspectionCompleted(inspectionId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: { project: true }
    })

    if (!inspection) return

    await triggerInspectionNotification({
      type: 'inspection_completed',
      inspectionId,
      projectId: inspection.project_id,
      companyId: inspection.company_id
    })

  } catch (error) {
    console.error('Failed to notify inspection completion:', error)
  }
}

/**
 * Trigger notification when critical finding is identified
 */
export async function notifyCriticalFinding(inspectionId: number, findingId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: { project: true }
    })

    if (!inspection) return

    await triggerInspectionNotification({
      type: 'critical_finding',
      inspectionId,
      projectId: inspection.project_id,
      companyId: inspection.company_id,
      metadata: { findingId }
    })

  } catch (error) {
    console.error('Failed to notify critical finding:', error)
  }
}

/**
 * Trigger notification when high priority finding is identified
 */
export async function notifyHighFinding(inspectionId: number, findingId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: { project: true }
    })

    if (!inspection) return

    await triggerInspectionNotification({
      type: 'high_finding',
      inspectionId,
      projectId: inspection.project_id,
      companyId: inspection.company_id,
      metadata: { findingId }
    })

  } catch (error) {
    console.error('Failed to notify high finding:', error)
  }
}

/**
 * Trigger notification when inspection is scheduled
 */
export async function notifyInspectionScheduled(inspectionId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: { project: true }
    })

    if (!inspection) return

    await triggerInspectionNotification({
      type: 'inspection_scheduled',
      inspectionId,
      projectId: inspection.project_id,
      companyId: inspection.company_id
    })

  } catch (error) {
    console.error('Failed to notify inspection scheduled:', error)
  }
}

/**
 * Check for overdue inspections and send notifications
 */
export async function checkOverdueInspections(): Promise<void> {
  try {
    const overdueDate = new Date()
    overdueDate.setDate(overdueDate.getDate() - 1) // 1 day overdue

    const overdueInspections = await prisma.inspection.findMany({
      where: {
        status: 'SCHEDULED',
        scheduled_date: {
          lt: overdueDate
        }
      },
      include: {
        project: true
      }
    })

    for (const inspection of overdueInspections) {
      await triggerInspectionNotification({
        type: 'inspection_overdue',
        inspectionId: inspection.id,
        projectId: inspection.project_id,
        companyId: inspection.company_id
      })
    }

  } catch (error) {
    console.error('Failed to check overdue inspections:', error)
  }
}

/**
 * Generate HTML email content
 */
function generateEmailHTML(notificationData: { title: string; message: string }): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${notificationData.title}</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f8f9fa; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${notificationData.title}</h1>
        </div>
        <div class="content">
          <p>${notificationData.message}</p>
          <p>Please log in to your account to view the details.</p>
        </div>
        <div class="footer">
          <p>This is an automated notification from Construction SaaS.</p>
        </div>
      </div>
    </body>
    </html>
  `
}

/**
 * Initialize notification triggers (call this on app startup)
 */
export function initializeNotificationTriggers(): void {
  // Set up periodic check for overdue inspections
  if (typeof global !== 'undefined') {
    setInterval(checkOverdueInspections, 60 * 60 * 1000) // Check every hour
  }
}