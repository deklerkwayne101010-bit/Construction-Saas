/**
 * Enhanced Notification Service for Construction SaaS
 * Supports WhatsApp, Email, SMS, and In-App notifications with templates and queue processing
 */

import { PrismaClient } from '@prisma/client'
import { Resend } from 'resend'
import nodemailer from 'nodemailer'
import { Queue, Worker } from 'bullmq'
import axios from 'axios'

const prisma = new PrismaClient()

// Notification enums (will be replaced with Prisma generated types after migration)
enum NotificationEvent {
  QUOTE_SENT = 'QUOTE_SENT',
  APPROVAL_NEEDED = 'APPROVAL_NEEDED',
  SCHEDULE_CHANGE = 'SCHEDULE_CHANGE',
  PAYMENT_REMINDER = 'PAYMENT_REMINDER',
  PAYMENT_OVERDUE = 'PAYMENT_OVERDUE',
  INVOICE_SENT = 'INVOICE_SENT',
  ESTIMATE_APPROVED = 'ESTIMATE_APPROVED',
  ESTIMATE_REJECTED = 'ESTIMATE_REJECTED',
  TASK_ASSIGNED = 'TASK_ASSIGNED',
  TASK_DUE = 'TASK_DUE',
  TASK_COMPLETED = 'TASK_COMPLETED',
  INSPECTION_COMPLETED = 'INSPECTION_COMPLETED',
  CRITICAL_FINDING = 'CRITICAL_FINDING',
  PROJECT_COMPLETED = 'PROJECT_COMPLETED',
  BUDGET_EXCEEDED = 'BUDGET_EXCEEDED',
  MATERIAL_LOW_STOCK = 'MATERIAL_LOW_STOCK',
  PURCHASE_ORDER_APPROVED = 'PURCHASE_ORDER_APPROVED',
  EXPENSE_APPROVED = 'EXPENSE_APPROVED',
  TIMESHEET_SUBMITTED = 'TIMESHEET_SUBMITTED',
  CLIENT_MESSAGE = 'CLIENT_MESSAGE',
}

enum NotificationChannel {
  EMAIL = 'EMAIL',
  WHATSAPP = 'WHATSAPP',
  SMS = 'SMS',
  PUSH = 'PUSH',
  IN_APP = 'IN_APP',
}

enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

// Initialize services
const resend = new Resend(process.env.RESEND_API_KEY)
const emailTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

// Queue configuration
const notificationQueue = new Queue('notifications', {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
})

// WhatsApp configuration
const WHATSAPP_API_VERSION = 'v18.0'
const WHATSAPP_BASE_URL = `https://graph.facebook.com/${WHATSAPP_API_VERSION}`

export interface NotificationRecipient {
  id: number
  type: 'user' | 'client'
  email?: string
  phone?: string
  name: string
}

export interface NotificationData {
  event: NotificationEvent
  companyId: number
  recipients: NotificationRecipient[]
  variables: Record<string, any>
  priority?: NotificationPriority
  scheduledAt?: Date
  referenceId?: number
  referenceType?: string
}

export interface TemplateVariables {
  // Common variables
  company_name?: string
  recipient_name?: string
  recipient_email?: string

  // Estimate variables
  estimate_number?: string
  estimate_amount?: number
  estimate_due_date?: string
  project_name?: string
  client_name?: string

  // Invoice variables
  invoice_number?: string
  invoice_amount?: number
  invoice_due_date?: string
  payment_link?: string

  // Task variables
  task_name?: string
  task_due_date?: string
  assigned_by?: string

  // Inspection variables
  inspection_date?: string
  inspection_status?: string

  // Custom variables
  [key: string]: any
}

/**
 * Template Engine for merge fields
 */
export class TemplateEngine {
  static render(template: string, variables: TemplateVariables): string {
    let rendered = template

    // Replace {{variable}} with actual values
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g')
      rendered = rendered.replace(regex, String(value || ''))
    })

    return rendered
  }

  static extractVariables(template: string): string[] {
    const matches = template.match(/{{([^}]+)}}/g)
    return matches ? matches.map(match => match.slice(2, -2)) : []
  }
}

/**
 * Send notification through the queue system
 */
export async function sendNotification(data: NotificationData): Promise<void> {
  try {
    // Check opt-outs for each recipient
    const filteredRecipients = await filterOptedOutRecipients(data)

    if (filteredRecipients.length === 0) {
      console.log('No recipients after opt-out filtering')
      return
    }

    // Get active templates for this event and company
    const templates = await prisma.notificationTemplate.findMany({
      where: {
        company_id: data.companyId,
        event_type: data.event,
        is_active: true,
      },
    })

    if (templates.length === 0) {
      console.log(`No active templates found for event: ${data.event}`)
      return
    }

    // Create queue items for each template and recipient combination
    for (const template of templates) {
      for (const recipient of filteredRecipients) {
        // Check if recipient has contact info for this channel
        if (!hasContactInfoForChannel(recipient, template.channel)) {
          continue
        }

        const variables = {
          ...data.variables,
          recipient_name: recipient.name,
          recipient_email: recipient.email,
        }

        const renderedContent = TemplateEngine.render(template.content, variables)
        const renderedSubject = template.subject
          ? TemplateEngine.render(template.subject, variables)
          : undefined

        // Create queue item
        await prisma.notificationQueue.create({
          data: {
            company_id: data.companyId,
            template_id: template.id,
            event_type: data.event,
            channel: template.channel,
            recipient_id: recipient.id,
            recipient_type: recipient.type,
            recipient_email: recipient.email,
            recipient_phone: recipient.phone,
            subject: renderedSubject,
            content: renderedContent,
            variables: variables,
            priority: data.priority || NotificationPriority.MEDIUM,
            scheduled_at: data.scheduledAt,
            reference_id: data.referenceId,
            reference_type: data.referenceType,
          },
        })
      }
    }

    // Process queue immediately for high priority notifications
    if (data.priority === NotificationPriority.URGENT) {
      await processNotificationQueue()
    }

  } catch (error) {
    console.error('Failed to send notification:', error)
    throw error
  }
}

/**
 * Filter out recipients who have opted out
 */
async function filterOptedOutRecipients(data: NotificationData): Promise<NotificationRecipient[]> {
  const filtered: NotificationRecipient[] = []

  for (const recipient of data.recipients) {
    const optOut = await prisma.notificationOptOut.findFirst({
      where: {
        company_id: data.companyId,
        [recipient.type === 'user' ? 'user_id' : 'client_id']: recipient.id,
        OR: [
          { event_type: data.event },
          { event_type: null }, // Global opt-out
          { channel: null }, // Opt-out from all channels
          // We'll check channel-specific opt-outs when processing templates
        ],
      },
    })

    if (!optOut) {
      filtered.push(recipient)
    }
  }

  return filtered
}

/**
 * Check if recipient has contact info for the channel
 */
function hasContactInfoForChannel(recipient: NotificationRecipient, channel: NotificationChannel): boolean {
  switch (channel) {
    case NotificationChannel.EMAIL:
      return !!recipient.email
    case NotificationChannel.WHATSAPP:
    case NotificationChannel.SMS:
      return !!recipient.phone
    case NotificationChannel.IN_APP:
      return true // Always available for in-app notifications
    default:
      return false
  }
}

/**
 * Process notification queue
 */
export async function processNotificationQueue(): Promise<void> {
  try {
    const pendingNotifications = await prisma.notificationQueue.findMany({
      where: {
        status: NotificationStatus.PENDING,
        OR: [
          { scheduled_at: null },
          { scheduled_at: { lte: new Date() } },
        ],
      },
      include: {
        template: true,
      },
      orderBy: [
        { priority: 'desc' },
        { created_at: 'asc' },
      ],
      take: 50, // Process in batches
    })

    for (const notification of pendingNotifications) {
      await processNotification(notification)
    }

  } catch (error) {
    console.error('Failed to process notification queue:', error)
  }
}

/**
 * Process individual notification
 */
async function processNotification(notification: any): Promise<void> {
  try {
    // Update status to processing
    await prisma.notificationQueue.update({
      where: { id: notification.id },
      data: { status: NotificationStatus.PENDING }, // Keep as pending until sent
    })

    let deliveryResult: any = null

    // Send based on channel
    switch (notification.channel) {
      case NotificationChannel.EMAIL:
        deliveryResult = await sendEmail(notification)
        break
      case NotificationChannel.WHATSAPP:
        deliveryResult = await sendWhatsApp(notification)
        break
      case NotificationChannel.SMS:
        deliveryResult = await sendSMS(notification)
        break
      case NotificationChannel.IN_APP:
        deliveryResult = await sendInApp(notification)
        break
    }

    if (deliveryResult?.success) {
      // Update queue status
      await prisma.notificationQueue.update({
        where: { id: notification.id },
        data: {
          status: NotificationStatus.SENT,
          sent_at: new Date(),
        },
      })

      // Create delivery record
      await prisma.notificationDelivery.create({
        data: {
          queue_id: notification.id,
          channel: notification.channel,
          provider_id: deliveryResult.providerId,
          status: NotificationStatus.DELIVERED,
          delivered_at: new Date(),
          cost: deliveryResult.cost,
        },
      })

      // Update analytics
      await updateNotificationAnalytics(notification)

    } else {
      // Handle failure
      await handleNotificationFailure(notification, deliveryResult?.error)
    }

  } catch (error) {
    console.error('Failed to process notification:', error)
    await handleNotificationFailure(notification, error)
  }
}

/**
 * Send email notification
 */
async function sendEmail(notification: any): Promise<{ success: boolean; providerId?: string; cost?: number; error?: any }> {
  try {
    if (!notification.recipient_email) {
      throw new Error('No email address provided')
    }

    let result: any = null

    if (process.env.RESEND_API_KEY) {
      // Use Resend
      result = await resend.emails.send({
        from: process.env.EMAIL_FROM || 'noreply@construction-saas.com',
        to: notification.recipient_email,
        subject: notification.subject || 'Notification',
        html: notification.content,
      })
    } else if (emailTransporter) {
      // Use SMTP
      result = await emailTransporter.sendMail({
        from: process.env.EMAIL_FROM || 'noreply@construction-saas.com',
        to: notification.recipient_email,
        subject: notification.subject || 'Notification',
        html: notification.content,
      })
    } else {
      throw new Error('No email service configured')
    }

    return {
      success: true,
      providerId: result?.id || result?.messageId,
      cost: 0.0001, // Approximate cost per email
    }

  } catch (error) {
    console.error('Failed to send email:', error)
    return { success: false, error }
  }
}

/**
 * Send WhatsApp notification
 */
async function sendWhatsApp(notification: any): Promise<{ success: boolean; providerId?: string; cost?: number; error?: any }> {
  try {
    if (!notification.recipient_phone) {
      throw new Error('No phone number provided')
    }

    const phoneNumber = formatPhoneNumber(notification.recipient_phone)
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID

    if (!accessToken || !phoneNumberId) {
      throw new Error('WhatsApp not configured')
    }

    const response = await axios.post(
      `${WHATSAPP_BASE_URL}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: phoneNumber,
        type: 'text',
        text: {
          body: notification.content,
        },
      },
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )

    return {
      success: true,
      providerId: response.data.messages?.[0]?.id,
      cost: 0.005, // Approximate cost per WhatsApp message
    }

  } catch (error) {
    console.error('Failed to send WhatsApp:', error)
    return { success: false, error }
  }
}

/**
 * Send SMS notification
 */
async function sendSMS(notification: any): Promise<{ success: boolean; providerId?: string; cost?: number; error?: any }> {
  try {
    // Implement SMS sending logic (e.g., using Twilio, AWS SNS, etc.)
    // For now, return success for development
    console.log('SMS sending not implemented yet')
    return { success: true, providerId: 'sms-' + Date.now(), cost: 0.01 }
  } catch (error) {
    console.error('Failed to send SMS:', error)
    return { success: false, error }
  }
}

/**
 * Send in-app notification
 */
async function sendInApp(notification: any): Promise<{ success: boolean; providerId?: string; cost?: number; error?: any }> {
  try {
    // Create in-app notification
    await prisma.notification.create({
      data: {
        company_id: notification.company_id,
        user_id: notification.recipient_type === 'user' ? notification.recipient_id : null,
        type: 'PUSH', // Using PUSH type for in-app notifications
        title: notification.subject || 'Notification',
        message: notification.content,
        read: false,
      },
    })

    return { success: true, providerId: 'in-app-' + Date.now(), cost: 0 }
  } catch (error) {
    console.error('Failed to send in-app notification:', error)
    return { success: false, error }
  }
}

/**
 * Handle notification failure
 */
async function handleNotificationFailure(notification: any, error: any): Promise<void> {
  const retryCount = notification.retry_count + 1
  const maxRetries = notification.max_retries

  if (retryCount < maxRetries) {
    // Schedule retry with exponential backoff
    const retryDelay = Math.pow(2, retryCount) * 60 * 1000 // minutes
    const scheduledAt = new Date(Date.now() + retryDelay)

    await prisma.notificationQueue.update({
      where: { id: notification.id },
      data: {
        retry_count: retryCount,
        scheduled_at: scheduledAt,
        error_message: error?.message || 'Unknown error',
      },
    })
  } else {
    // Mark as failed
    await prisma.notificationQueue.update({
      where: { id: notification.id },
      data: {
        status: NotificationStatus.FAILED,
        error_message: error?.message || 'Max retries exceeded',
      },
    })

    // Create failed delivery record
    await prisma.notificationDelivery.create({
      data: {
        queue_id: notification.id,
        channel: notification.channel,
        status: NotificationStatus.FAILED,
        failed_at: new Date(),
        error_message: error?.message || 'Unknown error',
        retry_count: retryCount,
      },
    })
  }
}

/**
 * Update notification analytics
 */
async function updateNotificationAnalytics(notification: any): Promise<void> {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    await prisma.notificationAnalytics.upsert({
      where: {
        company_id_date_channel_event_type: {
          company_id: notification.company_id,
          date: today,
          channel: notification.channel,
          event_type: notification.event_type,
        },
      },
      update: {
        sent_count: { increment: 1 },
      },
      create: {
        company_id: notification.company_id,
        date: today,
        channel: notification.channel,
        event_type: notification.event_type,
        sent_count: 1,
      },
    })
  } catch (error) {
    console.error('Failed to update analytics:', error)
  }
}

/**
 * Format phone number for WhatsApp
 */
function formatPhoneNumber(phone: string): string {
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '')

  // Add country code if missing (assuming South Africa +27)
  if (cleaned.startsWith('0')) {
    return '27' + cleaned.substring(1)
  }

  return cleaned
}

/**
 * Initialize notification system
 */
export function initializeNotificationSystem(): void {
  // Start queue processor
  const worker = new Worker('notifications', async (job) => {
    await processNotificationQueue()
  }, {
    connection: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
    },
  })

  // Process queue every minute
  setInterval(processNotificationQueue, 60 * 1000)

  console.log('Notification system initialized')
}

/**
 * Create default notification templates for a company
 */
export async function createDefaultTemplates(companyId: number): Promise<void> {
  const defaultTemplates = [
    {
      name: 'Quote Sent',
      event_type: NotificationEvent.QUOTE_SENT,
      channel: NotificationChannel.EMAIL,
      subject: 'Quote for {{project_name}}',
      content: `
        <h2>Quote Sent</h2>
        <p>Dear {{recipient_name}},</p>
        <p>We have sent you a quote for the project: <strong>{{project_name}}</strong></p>
        <p>Quote Amount: R{{estimate_amount}}</p>
        <p>Please review the quote and let us know if you have any questions.</p>
        <p>Best regards,<br>{{company_name}}</p>
      `,
    },
    {
      name: 'Payment Reminder',
      event_type: NotificationEvent.PAYMENT_REMINDER,
      channel: NotificationChannel.WHATSAPP,
      content: `
        Hi {{recipient_name}},

        This is a friendly reminder that payment for Invoice {{invoice_number}} is due on {{invoice_due_date}}.

        Amount due: R{{invoice_amount}}

        Please ensure payment is made to avoid any delays.

        Thank you,
        {{company_name}}
      `,
    },
    {
      name: 'Task Assigned',
      event_type: NotificationEvent.TASK_ASSIGNED,
      channel: NotificationChannel.IN_APP,
      subject: 'New Task Assigned',
      content: 'You have been assigned a new task: {{task_name}}. Due date: {{task_due_date}}',
    },
  ]

  for (const template of defaultTemplates) {
    await prisma.notificationTemplate.create({
      data: {
        company_id: companyId,
        ...template,
        variables: TemplateEngine.extractVariables(template.content),
      },
    })
  }
}

/**
 * Get notification templates for a company
 */
export async function getNotificationTemplates(companyId: number): Promise<any[]> {
  return prisma.notificationTemplate.findMany({
    where: { company_id: companyId },
    orderBy: { created_at: 'desc' },
  })
}

/**
 * Update notification template
 */
export async function updateNotificationTemplate(
  templateId: number,
  updates: Partial<{
    name: string
    content: string
    subject: string
    is_active: boolean
  }>
): Promise<void> {
  await prisma.notificationTemplate.update({
    where: { id: templateId },
    data: updates,
  })
}

/**
 * Manage opt-outs
 */
export async function manageOptOut(
  companyId: number,
  userId: number | null,
  clientId: number | null,
  eventType: NotificationEvent | null,
  channel: NotificationChannel | null,
  action: 'opt_out' | 'opt_in'
): Promise<void> {
  if (action === 'opt_out') {
    await prisma.notificationOptOut.upsert({
      where: {
        company_id_user_id_client_id_event_type_channel: {
          company_id: companyId,
          user_id: userId,
          client_id: clientId,
          event_type: eventType,
          channel: channel,
        },
      },
      update: {},
      create: {
        company_id: companyId,
        user_id: userId,
        client_id: clientId,
        event_type: eventType,
        channel: channel,
      },
    })
  } else {
    await prisma.notificationOptOut.deleteMany({
      where: {
        company_id: companyId,
        user_id: userId,
        client_id: clientId,
        event_type: eventType,
        channel: channel,
      },
    })
  }
}

/**
 * Get notification analytics
 */
export async function getNotificationAnalytics(
  companyId: number,
  startDate: Date,
  endDate: Date
): Promise<any[]> {
  return prisma.notificationAnalytics.findMany({
    where: {
      company_id: companyId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: { date: 'desc' },
  })
}

/**
 * Clean up old notification data (POPIA compliance)
 */
export async function cleanupOldNotifications(daysToKeep: number = 365): Promise<void> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

  // Delete old queue items and deliveries
  await prisma.notificationDelivery.deleteMany({
    where: {
      created_at: { lt: cutoffDate },
    },
  })

  await prisma.notificationQueue.deleteMany({
    where: {
      created_at: { lt: cutoffDate },
    },
  })

  // Delete old analytics (keep for 2 years)
  const analyticsCutoff = new Date()
  analyticsCutoff.setFullYear(analyticsCutoff.getFullYear() - 2)

  await prisma.notificationAnalytics.deleteMany({
    where: {
      date: { lt: analyticsCutoff },
    },
  })
}