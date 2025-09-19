import { z } from 'zod'

// Common validation schemas
export const commonSchemas = {
  id: z.number().int().positive(),
  email: z.string().email(),
  phone: z.string().optional(),
  address: z.string().optional(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  date: z.string().datetime().or(z.date()),
  amount: z.number().positive(),
  quantity: z.number().positive(),
  status: z.string(),
  notes: z.string().optional()
}

// Entity-specific validation schemas
export const companySchema = {
  create: z.object({
    name: commonSchemas.name,
    address: commonSchemas.address,
    phone: commonSchemas.phone,
    email: commonSchemas.email,
    default_vat_rate: z.number().min(0).max(100).optional()
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    address: commonSchemas.address,
    phone: commonSchemas.phone,
    email: commonSchemas.email,
    default_vat_rate: z.number().min(0).max(100).optional()
  })
}

export const userSchema = {
  create: z.object({
    name: commonSchemas.name,
    email: commonSchemas.email,
    password: z.string().min(6),
    role: z.enum(['OWNER', 'MANAGER', 'ESTIMATOR', 'FOREMAN', 'CREW', 'ACCOUNTANT', 'CLIENT'])
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    email: commonSchemas.email.optional(),
    role: z.enum(['OWNER', 'MANAGER', 'ESTIMATOR', 'FOREMAN', 'CREW', 'ACCOUNTANT', 'CLIENT']).optional(),
    password: z.string().min(6).optional()
  })
}

export const clientSchema = {
  create: z.object({
    name: commonSchemas.name,
    contact_person: commonSchemas.name.optional(),
    email: commonSchemas.email,
    phone: commonSchemas.phone,
    address: commonSchemas.address
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    contact_person: commonSchemas.name.optional(),
    email: commonSchemas.email.optional(),
    phone: commonSchemas.phone,
    address: commonSchemas.address
  })
}

export const siteSchema = {
  create: z.object({
    client_id: commonSchemas.id,
    name: commonSchemas.name,
    address: commonSchemas.address,
    latitude: z.number().optional(),
    longitude: z.number().optional()
  }),
  update: z.object({
    client_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    address: commonSchemas.address,
    latitude: z.number().optional(),
    longitude: z.number().optional()
  })
}

export const projectSchema = {
  create: z.object({
    client_id: commonSchemas.id,
    site_id: commonSchemas.id,
    name: commonSchemas.name,
    description: commonSchemas.description,
    status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    budget: commonSchemas.amount.optional()
  }),
  update: z.object({
    client_id: commonSchemas.id.optional(),
    site_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']).optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    budget: commonSchemas.amount.optional()
  })
}

export const inspectionSchema = {
  create: z.object({
    project_id: commonSchemas.id,
    inspector_id: commonSchemas.id.optional(),
    scheduled_date: commonSchemas.date,
    status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']),
    notes: commonSchemas.notes,
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    accuracy: z.number().optional()
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    inspector_id: commonSchemas.id.optional(),
    scheduled_date: commonSchemas.date.optional(),
    completed_date: commonSchemas.date.optional(),
    status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']).optional(),
    notes: commonSchemas.notes,
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    accuracy: z.number().optional()
  })
}

export const inspectionFindingSchema = {
  create: z.object({
    inspection_id: commonSchemas.id,
    description: commonSchemas.description,
    severity: z.string().min(1),
    status: z.string().optional(),
    area: z.string().optional(),
    measurements: z.any().optional()
  }),
  update: z.object({
    inspection_id: commonSchemas.id.optional(),
    description: commonSchemas.description,
    severity: z.string().min(1).optional(),
    status: z.string().optional(),
    area: z.string().optional(),
    measurements: z.any().optional()
  })
}

export const inspectionPhotoSchema = {
  create: z.object({
    inspection_id: commonSchemas.id,
    finding_id: commonSchemas.id.optional(),
    filename: z.string().min(1),
    original_name: z.string().min(1),
    url: z.string().url(),
    size: z.number().positive(),
    mime_type: z.string().min(1),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    accuracy: z.number().optional(),
    exif_data: z.any().optional()
  }),
  update: z.object({
    inspection_id: commonSchemas.id.optional(),
    finding_id: commonSchemas.id.optional(),
    filename: z.string().min(1).optional(),
    original_name: z.string().min(1).optional(),
    url: z.string().url().optional(),
    size: z.number().positive().optional(),
    mime_type: z.string().min(1).optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    accuracy: z.number().optional(),
    exif_data: z.any().optional()
  })
}

export const estimateSchema = {
  create: z.object({
    project_id: commonSchemas.id,
    client_id: commonSchemas.id.optional(),
    name: commonSchemas.name,
    status: z.enum(['DRAFT', 'SENT', 'APPROVED', 'REJECTED']).optional(),
    vat_rate: z.number().min(0).max(100).optional(),
    markup_percentage: z.number().min(0).optional(),
    discount_percentage: z.number().min(0).max(100).optional(),
    line_items: z.array(z.object({
      description: commonSchemas.description,
      category: z.enum(['LABOR', 'MATERIAL', 'OVERHEAD']),
      quantity: commonSchemas.quantity,
      unit_price: commonSchemas.amount,
      cost_breakdown: z.any().optional()
    })).optional()
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    client_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    status: z.enum(['DRAFT', 'SENT', 'APPROVED', 'REJECTED']).optional(),
    vat_rate: z.number().min(0).max(100).optional(),
    markup_percentage: z.number().min(0).optional(),
    discount_percentage: z.number().min(0).max(100).optional(),
    line_items: z.array(z.object({
      id: commonSchemas.id.optional(),
      description: commonSchemas.description,
      category: z.enum(['LABOR', 'MATERIAL', 'OVERHEAD']),
      quantity: commonSchemas.quantity,
      unit_price: commonSchemas.amount,
      cost_breakdown: z.any().optional()
    })).optional()
  })
}

export const scheduleSchema = {
  create: z.object({
    project_id: commonSchemas.id,
    name: commonSchemas.name,
    description: commonSchemas.description,
    start_date: commonSchemas.date,
    end_date: commonSchemas.date,
    working_hours_start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    working_hours_end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    working_days: z.array(z.string()).optional(),
    timezone: z.string().optional(),
    auto_conflict_check: z.boolean().optional(),
    notification_settings: z.any().optional(),
    calendar_sync_enabled: z.boolean().optional(),
    calendar_sync_url: z.string().url().optional()
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    status: z.string().optional(),
    working_hours_start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    working_hours_end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    working_days: z.array(z.string()).optional(),
    timezone: z.string().optional(),
    auto_conflict_check: z.boolean().optional(),
    notification_settings: z.any().optional(),
    calendar_sync_enabled: z.boolean().optional(),
    calendar_sync_url: z.string().url().optional()
  })
}

export const taskSchema = {
  create: z.object({
    schedule_id: commonSchemas.id,
    name: commonSchemas.name,
    description: commonSchemas.description,
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED']),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    estimated_hours: z.number().positive().optional(),
    assigned_to: commonSchemas.id.optional(),
    dependencies: z.array(commonSchemas.id).optional(),
    location: z.string().optional(),
    weather_dependent: z.boolean().optional(),
    requires_permit: z.boolean().optional(),
    permit_number: z.string().optional(),
    safety_requirements: z.any().optional(),
    quality_checkpoints: z.any().optional()
  }),
  update: z.object({
    schedule_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED']).optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    estimated_hours: z.number().positive().optional(),
    progress: z.number().min(0).max(100).optional(),
    assigned_to: commonSchemas.id.optional(),
    dependencies: z.array(commonSchemas.id).optional(),
    location: z.string().optional(),
    weather_dependent: z.boolean().optional(),
    requires_permit: z.boolean().optional(),
    permit_number: z.string().optional(),
    safety_requirements: z.any().optional(),
    quality_checkpoints: z.any().optional()
  })
}

export const timesheetSchema = {
  create: z.object({
    task_id: commonSchemas.id,
    date: commonSchemas.date,
    hours: z.number().positive(),
    description: commonSchemas.description
  }),
  update: z.object({
    task_id: commonSchemas.id.optional(),
    date: commonSchemas.date.optional(),
    hours: z.number().positive().optional(),
    description: commonSchemas.description
  })
}

export const materialSchema = {
  create: z.object({
    name: commonSchemas.name,
    description: commonSchemas.description,
    unit: z.string().min(1),
    unit_price: commonSchemas.amount
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    unit: z.string().min(1).optional(),
    unit_price: commonSchemas.amount.optional()
  })
}

export const supplierSchema = {
  create: z.object({
    name: commonSchemas.name,
    contact_person: commonSchemas.name.optional(),
    email: commonSchemas.email,
    phone: commonSchemas.phone,
    address: commonSchemas.address
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    contact_person: commonSchemas.name.optional(),
    email: commonSchemas.email.optional(),
    phone: commonSchemas.phone,
    address: commonSchemas.address
  })
}

export const purchaseOrderSchema = {
  create: z.object({
    supplier_id: commonSchemas.id,
    status: z.enum(['DRAFT', 'SENT', 'RECEIVED', 'CANCELLED']),
    order_date: commonSchemas.date.optional(),
    total_amount: commonSchemas.amount
  }),
  update: z.object({
    supplier_id: commonSchemas.id.optional(),
    status: z.enum(['DRAFT', 'SENT', 'RECEIVED', 'CANCELLED']).optional(),
    order_date: commonSchemas.date.optional(),
    total_amount: commonSchemas.amount.optional()
  })
}

export const invoiceSchema = {
  create: z.object({
    project_id: commonSchemas.id.optional(),
    client_id: commonSchemas.id,
    invoice_number: z.string().min(1),
    status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE']),
    issue_date: commonSchemas.date.optional(),
    due_date: commonSchemas.date,
    total_amount: commonSchemas.amount
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    client_id: commonSchemas.id.optional(),
    invoice_number: z.string().min(1).optional(),
    status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE']).optional(),
    issue_date: commonSchemas.date.optional(),
    due_date: commonSchemas.date.optional(),
    total_amount: commonSchemas.amount.optional()
  })
}

// New scheduling validation schemas
export const taskAssignmentSchema = {
  create: z.object({
    task_id: commonSchemas.id,
    user_id: commonSchemas.id,
    role: z.string().min(1),
    hours_allocated: z.number().positive().optional()
  }),
  update: z.object({
    task_id: commonSchemas.id.optional(),
    user_id: commonSchemas.id.optional(),
    role: z.string().min(1).optional(),
    hours_allocated: z.number().positive().optional(),
    is_active: z.boolean().optional()
  })
}

export const taskEquipmentSchema = {
  create: z.object({
    task_id: commonSchemas.id,
    equipment_id: commonSchemas.id,
    quantity: z.number().int().positive().optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    notes: commonSchemas.notes
  }),
  update: z.object({
    task_id: commonSchemas.id.optional(),
    equipment_id: commonSchemas.id.optional(),
    quantity: z.number().int().positive().optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    notes: commonSchemas.notes
  })
}

export const calendarEventSchema = {
  create: z.object({
    schedule_id: commonSchemas.id,
    title: commonSchemas.name,
    description: commonSchemas.description,
    event_type: z.enum(['TASK', 'MEETING', 'BREAK', 'TRAVEL', 'MAINTENANCE']),
    start_date: commonSchemas.date,
    end_date: commonSchemas.date,
    is_all_day: z.boolean().optional(),
    location: z.string().optional(),
    attendees: z.array(commonSchemas.id).optional(),
    recurrence: z.any().optional(),
    reminders: z.any().optional(),
    color: z.string().optional()
  }),
  update: z.object({
    schedule_id: commonSchemas.id.optional(),
    title: commonSchemas.name.optional(),
    description: commonSchemas.description,
    event_type: z.enum(['TASK', 'MEETING', 'BREAK', 'TRAVEL', 'MAINTENANCE']).optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional(),
    is_all_day: z.boolean().optional(),
    location: z.string().optional(),
    attendees: z.array(commonSchemas.id).optional(),
    recurrence: z.any().optional(),
    reminders: z.any().optional(),
    color: z.string().optional()
  })
}

export const scheduleNotificationSchema = {
  create: z.object({
    schedule_id: commonSchemas.id,
    user_id: commonSchemas.id,
    type: z.string().min(1),
    frequency: z.enum(['NONE', 'DAILY', 'WEEKLY', 'IMMEDIATE']).optional(),
    enabled: z.boolean().optional(),
    settings: z.any().optional()
  }),
  update: z.object({
    schedule_id: commonSchemas.id.optional(),
    user_id: commonSchemas.id.optional(),
    type: z.string().min(1).optional(),
    frequency: z.enum(['NONE', 'DAILY', 'WEEKLY', 'IMMEDIATE']).optional(),
    enabled: z.boolean().optional(),
    settings: z.any().optional()
  })
}

export const taskNotificationSchema = {
  create: z.object({
    task_id: commonSchemas.id,
    user_id: commonSchemas.id,
    type: z.string().min(1),
    message: z.string().min(1)
  }),
  update: z.object({
    task_id: commonSchemas.id.optional(),
    user_id: commonSchemas.id.optional(),
    type: z.string().min(1).optional(),
    message: z.string().min(1).optional(),
    read: z.boolean().optional()
  })
}

export const calendarExportSchema = {
  create: z.object({
    schedule_id: commonSchemas.id.optional(),
    format: z.enum(['ICS', 'GOOGLE_CALENDAR', 'OUTLOOK']),
    name: commonSchemas.name,
    settings: z.any().optional()
  }),
  update: z.object({
    schedule_id: commonSchemas.id.optional(),
    format: z.enum(['ICS', 'GOOGLE_CALENDAR', 'OUTLOOK']).optional(),
    name: commonSchemas.name.optional(),
    settings: z.any().optional()
  })
}

export const equipmentSchema = {
  create: z.object({
    name: commonSchemas.name,
    description: commonSchemas.description,
    equipment_type: z.string().min(1),
    category: z.string().optional(),
    serial_number: z.string().optional(),
    purchase_date: commonSchemas.date.optional(),
    location: z.string().optional(),
    maintenance_schedule: z.any().optional(),
    fuel_type: z.string().optional(),
    fuel_capacity: z.number().positive().optional(),
    operating_cost_per_hour: z.number().positive().optional(),
    requires_certification: z.boolean().optional(),
    certification_requirements: z.any().optional(),
    availability_schedule: z.any().optional()
  }),
  update: z.object({
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    equipment_type: z.string().min(1).optional(),
    category: z.string().optional(),
    serial_number: z.string().optional(),
    status: z.enum(['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE']).optional(),
    location: z.string().optional(),
    maintenance_schedule: z.any().optional(),
    fuel_type: z.string().optional(),
    fuel_capacity: z.number().positive().optional(),
    operating_cost_per_hour: z.number().positive().optional(),
    requires_certification: z.boolean().optional(),
    certification_requirements: z.any().optional(),
    availability_schedule: z.any().optional()
  })
}

export const expenseSchema = {
  create: z.object({
    project_id: commonSchemas.id.optional(),
    description: commonSchemas.description,
    amount: commonSchemas.amount,
    tax_amount: z.number().min(0).optional(),
    date: commonSchemas.date,
    category: z.string().optional(),
    receipt_url: z.string().url().optional(),
    receipt_filename: z.string().optional(),
    notes: commonSchemas.notes
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    description: commonSchemas.description,
    amount: commonSchemas.amount.optional(),
    tax_amount: z.number().min(0).optional(),
    date: commonSchemas.date.optional(),
    category: z.string().optional(),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'REIMBURSED']).optional(),
    receipt_url: z.string().url().optional(),
    receipt_filename: z.string().optional(),
    notes: commonSchemas.notes
  })
}

export const budgetSchema = {
  create: z.object({
    project_id: commonSchemas.id.optional(),
    name: commonSchemas.name,
    description: commonSchemas.description,
    category: z.string().min(1),
    total_budget: commonSchemas.amount,
    start_date: commonSchemas.date,
    end_date: commonSchemas.date.optional()
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    name: commonSchemas.name.optional(),
    description: commonSchemas.description,
    category: z.string().min(1).optional(),
    total_budget: commonSchemas.amount.optional(),
    status: z.enum(['ACTIVE', 'EXCEEDED', 'CLOSED']).optional(),
    start_date: commonSchemas.date.optional(),
    end_date: commonSchemas.date.optional()
  })
}

export const costVarianceSchema = {
  create: z.object({
    project_id: commonSchemas.id.optional(),
    budget_id: commonSchemas.id.optional(),
    category: z.string().min(1),
    budgeted_amount: commonSchemas.amount,
    actual_amount: commonSchemas.amount,
    period_start: commonSchemas.date,
    period_end: commonSchemas.date,
    notes: commonSchemas.notes
  }),
  update: z.object({
    project_id: commonSchemas.id.optional(),
    budget_id: commonSchemas.id.optional(),
    category: z.string().min(1).optional(),
    budgeted_amount: commonSchemas.amount.optional(),
    actual_amount: commonSchemas.amount.optional(),
    period_start: commonSchemas.date.optional(),
    period_end: commonSchemas.date.optional(),
    notes: commonSchemas.notes
  })
}