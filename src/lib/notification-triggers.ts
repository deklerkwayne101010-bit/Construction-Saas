/**
 * Notification Triggers for Construction SaaS
 * Automatically triggers notifications for key business events
 */

import { PrismaClient } from '@prisma/client'
import {
  sendNotification,
  NotificationRecipient
} from './enhanced-notification-service'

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

enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

const prisma = new PrismaClient()

/**
 * Trigger notification when estimate is sent to client
 */
export async function notifyEstimateSent(estimateId: number): Promise<void> {
  try {
    const estimate = await prisma.estimate.findUnique({
      where: { id: estimateId },
      include: {
        client: true,
        project: true,
        company: true,
      },
    })

    if (!estimate) return

    const recipients: NotificationRecipient[] = []

    // Add client as recipient
    if (estimate.client) {
      recipients.push({
        id: estimate.client.id,
        type: 'client',
        email: estimate.client.email || undefined,
        phone: estimate.client.phone || undefined,
        name: estimate.client.name,
      })
    }

    // Add internal users (estimators, managers)
    const internalUsers = await prisma.user.findMany({
      where: {
        company_id: estimate.company_id,
        role: { in: ['ESTIMATOR', 'MANAGER', 'OWNER'] },
      },
    })

    recipients.push(...internalUsers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.QUOTE_SENT,
      companyId: estimate.company_id,
      recipients,
      variables: {
        estimate_number: estimate.name,
        estimate_amount: estimate.total_amount,
        project_name: estimate.project?.name,
        client_name: estimate.client?.name,
        company_name: estimate.company?.name,
      },
      referenceId: estimateId,
      referenceType: 'estimate',
    })

  } catch (error) {
    console.error('Failed to notify estimate sent:', error)
  }
}

/**
 * Trigger notification when estimate approval is needed
 */
export async function notifyEstimateApprovalNeeded(estimateId: number): Promise<void> {
  try {
    const estimate = await prisma.estimate.findUnique({
      where: { id: estimateId },
      include: {
        client: true,
        project: true,
        company: true,
      },
    })

    if (!estimate) return

    const recipients: NotificationRecipient[] = []

    // Add managers and owners who can approve
    const approvers = await prisma.user.findMany({
      where: {
        company_id: estimate.company_id,
        role: { in: ['MANAGER', 'OWNER'] },
      },
    })

    recipients.push(...approvers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.APPROVAL_NEEDED,
      companyId: estimate.company_id,
      recipients,
      priority: NotificationPriority.HIGH,
      variables: {
        estimate_number: estimate.name,
        estimate_amount: estimate.total_amount,
        project_name: estimate.project?.name,
        client_name: estimate.client?.name,
        company_name: estimate.company?.name,
      },
      referenceId: estimateId,
      referenceType: 'estimate',
    })

  } catch (error) {
    console.error('Failed to notify estimate approval needed:', error)
  }
}

/**
 * Trigger notification when estimate is approved/rejected
 */
export async function notifyEstimateStatusChanged(
  estimateId: number,
  status: 'APPROVED' | 'REJECTED',
  approvedBy?: number
): Promise<void> {
  try {
    const estimate = await prisma.estimate.findUnique({
      where: { id: estimateId },
      include: {
        client: true,
        project: true,
        company: true,
      },
    })

    if (!estimate) return

    const recipients: NotificationRecipient[] = []

    // Add client
    if (estimate.client) {
      recipients.push({
        id: estimate.client.id,
        type: 'client',
        email: estimate.client.email || undefined,
        phone: estimate.client.phone || undefined,
        name: estimate.client.name,
      })
    }

    // Add estimator who created the estimate
    const estimator = await prisma.estimateHistory.findFirst({
      where: { estimate_id: estimateId },
      include: { user: true },
      orderBy: { created_at: 'asc' },
    })

    if (estimator?.user) {
      recipients.push({
        id: estimator.user.id,
        type: 'user',
        email: estimator.user.email,
        name: estimator.user.name,
      })
    }

    const event = status === 'APPROVED'
      ? NotificationEvent.ESTIMATE_APPROVED
      : NotificationEvent.ESTIMATE_REJECTED

    await sendNotification({
      event,
      companyId: estimate.company_id,
      recipients,
      variables: {
        estimate_number: estimate.name,
        estimate_amount: estimate.total_amount,
        project_name: estimate.project?.name,
        client_name: estimate.client?.name,
        company_name: estimate.company?.name,
      },
      referenceId: estimateId,
      referenceType: 'estimate',
    })

  } catch (error) {
    console.error('Failed to notify estimate status changed:', error)
  }
}

/**
 * Trigger notification when invoice is sent
 */
export async function notifyInvoiceSent(invoiceId: number): Promise<void> {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        client: true,
        project: true,
        company: true,
      },
    })

    if (!invoice) return

    const recipients: NotificationRecipient[] = []

    // Add client
    if (invoice.client) {
      recipients.push({
        id: invoice.client.id,
        type: 'client',
        email: invoice.client.email || undefined,
        phone: invoice.client.phone || undefined,
        name: invoice.client.name,
      })
    }

    await sendNotification({
      event: NotificationEvent.INVOICE_SENT,
      companyId: invoice.company_id,
      recipients,
      variables: {
        invoice_number: invoice.invoice_number,
        invoice_amount: invoice.total_amount,
        invoice_due_date: invoice.due_date.toISOString().split('T')[0],
        project_name: invoice.project?.name,
        client_name: invoice.client?.name,
        company_name: invoice.company?.name,
      },
      referenceId: invoiceId,
      referenceType: 'invoice',
    })

  } catch (error) {
    console.error('Failed to notify invoice sent:', error)
  }
}

/**
 * Trigger payment reminder notifications
 */
export async function notifyPaymentReminder(invoiceId: number, reminderType: string): Promise<void> {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        client: true,
        project: true,
        company: true,
      },
    })

    if (!invoice) return

    const recipients: NotificationRecipient[] = []

    // Add client
    if (invoice.client) {
      recipients.push({
        id: invoice.client.id,
        type: 'client',
        email: invoice.client.email || undefined,
        phone: invoice.client.phone || undefined,
        name: invoice.client.name,
      })
    }

    const event = reminderType === 'overdue'
      ? NotificationEvent.PAYMENT_OVERDUE
      : NotificationEvent.PAYMENT_REMINDER

    const priority = reminderType === 'overdue'
      ? NotificationPriority.URGENT
      : NotificationPriority.HIGH

    await sendNotification({
      event,
      companyId: invoice.company_id,
      recipients,
      priority,
      variables: {
        invoice_number: invoice.invoice_number,
        invoice_amount: invoice.balance_due,
        invoice_due_date: invoice.due_date.toISOString().split('T')[0],
        project_name: invoice.project?.name,
        client_name: invoice.client?.name,
        company_name: invoice.company?.name,
      },
      referenceId: invoiceId,
      referenceType: 'invoice',
    })

  } catch (error) {
    console.error('Failed to notify payment reminder:', error)
  }
}

/**
 * Trigger notification when task is assigned
 */
export async function notifyTaskAssigned(taskId: number): Promise<void> {
  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignee: true,
        schedule: {
          include: {
            project: true,
            company: true,
          },
        },
      },
    })

    if (!task || !task.assignee) return

    const recipients: NotificationRecipient[] = []

    // Add assignee
    recipients.push({
      id: task.assignee.id,
      type: 'user',
      email: task.assignee.email,
      name: task.assignee.name,
    })

    await sendNotification({
      event: NotificationEvent.TASK_ASSIGNED,
      companyId: task.schedule.company_id,
      recipients,
      variables: {
        task_name: task.name,
        task_due_date: task.end_date?.toISOString().split('T')[0],
        project_name: task.schedule.project?.name,
        assigned_by: 'System', // Could be enhanced to track who assigned
        company_name: task.schedule.company?.name,
      },
      referenceId: taskId,
      referenceType: 'task',
    })

  } catch (error) {
    console.error('Failed to notify task assigned:', error)
  }
}

/**
 * Trigger notification when task is due
 */
export async function notifyTaskDue(taskId: number): Promise<void> {
  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignee: true,
        schedule: {
          include: {
            project: true,
            company: true,
          },
        },
      },
    })

    if (!task || !task.assignee) return

    const recipients: NotificationRecipient[] = []

    // Add assignee
    recipients.push({
      id: task.assignee.id,
      type: 'user',
      email: task.assignee.email,
      name: task.assignee.name,
    })

    // Add project manager/foreman
    const managers = await prisma.user.findMany({
      where: {
        company_id: task.schedule.company_id,
        role: { in: ['MANAGER', 'FOREMAN'] },
      },
    })

    recipients.push(...managers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.TASK_DUE,
      companyId: task.schedule.company_id,
      recipients,
      priority: NotificationPriority.HIGH,
      variables: {
        task_name: task.name,
        task_due_date: task.end_date?.toISOString().split('T')[0],
        project_name: task.schedule.project?.name,
        company_name: task.schedule.company?.name,
      },
      referenceId: taskId,
      referenceType: 'task',
    })

  } catch (error) {
    console.error('Failed to notify task due:', error)
  }
}

/**
 * Trigger notification when task is completed
 */
export async function notifyTaskCompleted(taskId: number): Promise<void> {
  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignee: true,
        schedule: {
          include: {
            project: true,
            company: true,
          },
        },
      },
    })

    if (!task) return

    const recipients: NotificationRecipient[] = []

    // Add project managers and foremen
    const managers = await prisma.user.findMany({
      where: {
        company_id: task.schedule.company_id,
        role: { in: ['MANAGER', 'FOREMAN', 'OWNER'] },
      },
    })

    recipients.push(...managers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.TASK_COMPLETED,
      companyId: task.schedule.company_id,
      recipients,
      variables: {
        task_name: task.name,
        project_name: task.schedule.project?.name,
        company_name: task.schedule.company?.name,
      },
      referenceId: taskId,
      referenceType: 'task',
    })

  } catch (error) {
    console.error('Failed to notify task completed:', error)
  }
}

/**
 * Trigger notification when inspection is completed
 */
export async function notifyInspectionCompleted(inspectionId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: {
        inspector: true,
        project: {
          include: {
            client: true,
            company: true,
          },
        },
      },
    })

    if (!inspection) return

    const recipients: NotificationRecipient[] = []

    // Add estimators and managers
    const internalUsers = await prisma.user.findMany({
      where: {
        company_id: inspection.company_id,
        role: { in: ['ESTIMATOR', 'MANAGER', 'OWNER'] },
      },
    })

    recipients.push(...internalUsers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.INSPECTION_COMPLETED,
      companyId: inspection.company_id,
      recipients,
      variables: {
        inspection_date: inspection.completed_date?.toISOString().split('T')[0],
        project_name: inspection.project?.name,
        client_name: inspection.project?.client?.name,
        company_name: inspection.project?.company?.name,
      },
      referenceId: inspectionId,
      referenceType: 'inspection',
    })

  } catch (error) {
    console.error('Failed to notify inspection completed:', error)
  }
}

/**
 * Trigger notification for critical findings
 */
export async function notifyCriticalFinding(inspectionId: number, findingId: number): Promise<void> {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: inspectionId },
      include: {
        project: {
          include: {
            client: true,
            company: true,
          },
        },
      },
    })

    if (!inspection) return

    const recipients: NotificationRecipient[] = []

    // Add all managers, foremen, and owners
    const urgentRecipients = await prisma.user.findMany({
      where: {
        company_id: inspection.company_id,
        role: { in: ['OWNER', 'MANAGER', 'FOREMAN'] },
      },
    })

    recipients.push(...urgentRecipients.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.CRITICAL_FINDING,
      companyId: inspection.company_id,
      recipients,
      priority: NotificationPriority.URGENT,
      variables: {
        inspection_date: inspection.completed_date?.toISOString().split('T')[0],
        project_name: inspection.project?.name,
        client_name: inspection.project?.client?.name,
        company_name: inspection.project?.company?.name,
      },
      referenceId: inspectionId,
      referenceType: 'inspection',
    })

  } catch (error) {
    console.error('Failed to notify critical finding:', error)
  }
}

/**
 * Trigger notification when project is completed
 */
export async function notifyProjectCompleted(projectId: number): Promise<void> {
  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        client: true,
        company: true,
      },
    })

    if (!project) return

    const recipients: NotificationRecipient[] = []

    // Add client
    if (project.client) {
      recipients.push({
        id: project.client.id,
        type: 'client',
        email: project.client.email || undefined,
        phone: project.client.phone || undefined,
        name: project.client.name,
      })
    }

    // Add all company users
    const companyUsers = await prisma.user.findMany({
      where: {
        company_id: project.company_id,
      },
    })

    recipients.push(...companyUsers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.PROJECT_COMPLETED,
      companyId: project.company_id,
      recipients,
      variables: {
        project_name: project.name,
        client_name: project.client?.name,
        company_name: project.company?.name,
      },
      referenceId: projectId,
      referenceType: 'project',
    })

  } catch (error) {
    console.error('Failed to notify project completed:', error)
  }
}

/**
 * Trigger notification when budget is exceeded
 */
export async function notifyBudgetExceeded(budgetId: number): Promise<void> {
  try {
    const budget = await prisma.budget.findUnique({
      where: { id: budgetId },
      include: {
        creator: true,
        company: true,
        project: true,
      },
    })

    if (!budget) return

    const recipients: NotificationRecipient[] = []

    // Add budget creator and managers
    const managers = await prisma.user.findMany({
      where: {
        company_id: budget.company_id,
        role: { in: ['OWNER', 'MANAGER'] },
      },
    })

    recipients.push(...managers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    if (budget.creator) {
      recipients.push({
        id: budget.creator.id,
        type: 'user',
        email: budget.creator.email,
        name: budget.creator.name,
      })
    }

    await sendNotification({
      event: NotificationEvent.BUDGET_EXCEEDED,
      companyId: budget.company_id,
      recipients,
      priority: NotificationPriority.HIGH,
      variables: {
        project_name: budget.project?.name,
        company_name: budget.company?.name,
      },
      referenceId: budgetId,
      referenceType: 'budget',
    })

  } catch (error) {
    console.error('Failed to notify budget exceeded:', error)
  }
}

/**
 * Trigger notification when material stock is low
 */
export async function notifyLowMaterialStock(materialId: number): Promise<void> {
  try {
    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        company: true,
      },
    })

    if (!material) return

    const recipients: NotificationRecipient[] = []

    // Add managers and accountants
    const managers = await prisma.user.findMany({
      where: {
        company_id: material.company_id,
        role: { in: ['OWNER', 'MANAGER', 'ACCOUNTANT'] },
      },
    })

    recipients.push(...managers.map((user: any) => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.MATERIAL_LOW_STOCK,
      companyId: material.company_id,
      recipients,
      variables: {
        company_name: material.company?.name,
      },
      referenceId: materialId,
      referenceType: 'material',
    })

  } catch (error) {
    console.error('Failed to notify low material stock:', error)
  }
}

/**
 * Trigger notification when purchase order is approved
 */
export async function notifyPurchaseOrderApproved(poId: number): Promise<void> {
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: {
        supplier: true,
        project: true,
        company: true,
        creator: true,
      },
    })

    if (!po) return

    const recipients: NotificationRecipient[] = []

    // Add PO creator
    if (po.creator) {
      recipients.push({
        id: po.creator.id,
        type: 'user',
        email: po.creator.email,
        name: po.creator.name,
      })
    }

    await sendNotification({
      event: NotificationEvent.PURCHASE_ORDER_APPROVED,
      companyId: po.company_id,
      recipients,
      variables: {
        project_name: po.project?.name,
        company_name: po.company?.name,
      },
      referenceId: poId,
      referenceType: 'purchase_order',
    })

  } catch (error) {
    console.error('Failed to notify purchase order approved:', error)
  }
}

/**
 * Trigger notification when expense is approved
 */
export async function notifyExpenseApproved(expenseId: number): Promise<void> {
  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        user: true,
        approver: true,
        project: true,
        company: true,
      },
    })

    if (!expense) return

    const recipients: NotificationRecipient[] = []

    // Add expense submitter
    if (expense.user) {
      recipients.push({
        id: expense.user.id,
        type: 'user',
        email: expense.user.email,
        name: expense.user.name,
      })
    }

    await sendNotification({
      event: NotificationEvent.EXPENSE_APPROVED,
      companyId: expense.company_id,
      recipients,
      variables: {
        project_name: expense.project?.name,
        company_name: expense.company?.name,
      },
      referenceId: expenseId,
      referenceType: 'expense',
    })

  } catch (error) {
    console.error('Failed to notify expense approved:', error)
  }
}

/**
 * Trigger notification when timesheet is submitted
 */
export async function notifyTimesheetSubmitted(timesheetId: number): Promise<void> {
  try {
    const timesheet = await prisma.timesheet.findUnique({
      where: { id: timesheetId },
      include: {
        user: true,
        task: {
          include: {
            schedule: {
              include: {
                project: true,
                company: true,
              },
            },
          },
        },
      },
    })

    if (!timesheet) return

    const recipients: NotificationRecipient[] = []

    // Add managers and foremen
    const managers = await prisma.user.findMany({
      where: {
        company_id: timesheet.task.schedule.company_id,
        role: { in: ['OWNER', 'MANAGER', 'FOREMAN'] },
      },
    })

    recipients.push(...managers.map(user => ({
      id: user.id,
      type: 'user' as const,
      email: user.email,
      name: user.name,
    })))

    await sendNotification({
      event: NotificationEvent.TIMESHEET_SUBMITTED,
      companyId: timesheet.task.schedule.company_id,
      recipients,
      variables: {
        project_name: timesheet.task.schedule.project?.name,
        company_name: timesheet.task.schedule.company?.name,
      },
      referenceId: timesheetId,
      referenceType: 'timesheet',
    })

  } catch (error) {
    console.error('Failed to notify timesheet submitted:', error)
  }
}

/**
 * Schedule recurring notifications (payment reminders, task due dates, etc.)
 */
export async function scheduleRecurringNotifications(): Promise<void> {
  try {
    // Schedule payment reminders for overdue invoices
    const overdueInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['SENT', 'PARTIALLY_PAID'] },
        due_date: { lt: new Date() },
        balance_due: { gt: 0 },
      },
    })

    for (const invoice of overdueInvoices) {
      await notifyPaymentReminder(invoice.id, 'overdue')
    }

    // Schedule reminders for invoices due in 3 days
    const upcomingDueInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['SENT', 'PARTIALLY_PAID'] },
        due_date: {
          gte: new Date(),
          lt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        },
        balance_due: { gt: 0 },
      },
    })

    for (const invoice of upcomingDueInvoices) {
      await notifyPaymentReminder(invoice.id, 'reminder')
    }

    // Schedule task due notifications
    const dueTasks = await prisma.task.findMany({
      where: {
        status: { not: 'COMPLETED' },
        end_date: {
          gte: new Date(),
          lt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Due within 24 hours
        },
      },
      include: {
        schedule: true,
      },
    })

    for (const task of dueTasks) {
      await notifyTaskDue(task.id)
    }

  } catch (error) {
    console.error('Failed to schedule recurring notifications:', error)
  }
}

/**
 * Initialize notification triggers
 */
export function initializeNotificationTriggers(): void {
  // Schedule recurring notifications every hour
  setInterval(scheduleRecurringNotifications, 60 * 60 * 1000)

  console.log('Notification triggers initialized')
}