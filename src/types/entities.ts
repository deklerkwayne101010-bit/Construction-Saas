// Database entity types based on Prisma schema

export interface Company {
   id: number
   name: string
   address?: string
   phone?: string
   email?: string
   created_at: Date
   updated_at: Date
   inspections?: Inspection[]
   inspection_findings?: InspectionFinding[]
   inspection_photos?: InspectionPhoto[]
   consent_records?: ConsentRecord[]
   privacy_policies?: PrivacyPolicy[]
   data_retention_policies?: DataRetentionPolicy[]
}

export interface User {
   id: number
   company_id: number
   name: string
   email: string
   password: string
   role: UserRole
   created_at: Date
   updated_at: Date
   company?: Company
   consent_records?: ConsentRecord[]
   created_privacy_policies?: PrivacyPolicy[]
   created_data_retention_policies?: DataRetentionPolicy[]
}

export interface Client {
   id: number
   company_id: number
   name: string
   contact_person?: string
   email?: string
   phone?: string
   address?: string
   created_at: Date
   updated_at: Date
   company?: Company
   consent_records?: ConsentRecord[]
}

export interface Site {
  id: number
  company_id: number
  client_id: number
  name: string
  address: string
  latitude?: number
  longitude?: number
  created_at: Date
  updated_at: Date
  company?: Company
  client?: Client
}

export interface Project {
  id: number
  company_id: number
  client_id: number
  site_id: number
  name: string
  description?: string
  status: ProjectStatus
  start_date?: Date
  end_date?: Date
  budget?: number
  created_at: Date
  updated_at: Date
  company?: Company
  client?: Client
  site?: Site
}

export interface Inspection {
  id: number
  company_id: number
  project_id: number
  inspector_id?: number
  scheduled_date: Date
  completed_date?: Date
  status: InspectionStatus
  notes?: string
  latitude?: number
  longitude?: number
  accuracy?: number
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
  inspector?: User
  findings?: InspectionFinding[]
  photos?: InspectionPhoto[]
}

export interface InspectionFinding {
  id: number
  company_id: number
  inspection_id: number
  description: string
  severity: string
  status: string
  area?: string
  measurements?: any
  created_at: Date
  updated_at: Date
  company?: Company
  inspection?: Inspection
  photos?: InspectionPhoto[]
}

export interface InspectionPhoto {
  id: number
  company_id: number
  inspection_id: number
  finding_id?: number
  filename: string
  original_name: string
  url: string
  size: number
  mime_type: string
  latitude?: number
  longitude?: number
  accuracy?: number
  exif_data?: any
  created_at: Date
  updated_at: Date
  company?: Company
  inspection?: Inspection
  finding?: InspectionFinding
}

export interface Estimate {
  id: number
  company_id: number
  project_id: number
  name: string
  status: EstimateStatus
  total_amount: number
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
}

export interface EstimateLineItem {
  id: number
  company_id: number
  estimate_id: number
  description: string
  quantity: number
  unit_price: number
  total: number
  created_at: Date
  updated_at: Date
  company?: Company
  estimate?: Estimate
}

export interface Approval {
  id: number
  company_id: number
  estimate_id: number
  approver_id: number
  status: ApprovalStatus
  comments?: string
  approved_at?: Date
  created_at: Date
  updated_at: Date
  company?: Company
  estimate?: Estimate
  approver?: User
}

export interface VariationOrder {
  id: number
  company_id: number
  project_id: number
  description: string
  amount: number
  status: string
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
}

export interface Schedule {
  id: number
  company_id: number
  project_id: number
  name: string
  start_date: Date
  end_date: Date
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
}

export interface Task {
  id: number
  company_id: number
  schedule_id: number
  name: string
  description?: string
  status: TaskStatus
  start_date?: Date
  end_date?: Date
  assigned_to?: number
  created_at: Date
  updated_at: Date
  company?: Company
  schedule?: Schedule
  assignee?: User
}

export interface Timesheet {
  id: number
  company_id: number
  user_id: number
  task_id: number
  date: Date
  hours: number
  description?: string
  created_at: Date
  updated_at: Date
  company?: Company
  user?: User
  task?: Task
}

export interface Material {
  id: number
  company_id: number
  name: string
  description?: string
  unit: string
  unit_price: number
  created_at: Date
  updated_at: Date
  company?: Company
}

export interface Supplier {
  id: number
  company_id: number
  name: string
  contact_person?: string
  email?: string
  phone?: string
  address?: string
  created_at: Date
  updated_at: Date
  company?: Company
}

export interface PurchaseOrder {
  id: number
  company_id: number
  supplier_id: number
  status: PurchaseOrderStatus
  order_date: Date
  total_amount: number
  created_at: Date
  updated_at: Date
  company?: Company
  supplier?: Supplier
}

export interface POItem {
  id: number
  company_id: number
  po_id: number
  material_id: number
  quantity: number
  unit_price: number
  total: number
  created_at: Date
  updated_at: Date
  company?: Company
  purchase_order?: PurchaseOrder
  material?: Material
}

export interface GoodsReceipt {
  id: number
  company_id: number
  po_id: number
  received_date: Date
  notes?: string
  created_at: Date
  updated_at: Date
  company?: Company
  purchase_order?: PurchaseOrder
}

export interface Expense {
  id: number
  company_id: number
  project_id?: number
  description: string
  amount: number
  date: Date
  category?: string
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
}

export interface Equipment {
  id: number
  company_id: number
  name: string
  description?: string
  serial_number?: string
  purchase_date?: Date
  status: string
  created_at: Date
  updated_at: Date
  company?: Company
}

export interface Snag {
  id: number
  company_id: number
  project_id: number
  description: string
  status: string
  priority: string
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
}

export interface Invoice {
  id: number
  company_id: number
  project_id?: number
  client_id: number
  invoice_number: string
  status: InvoiceStatus
  issue_date: Date
  due_date: Date
  total_amount: number
  created_at: Date
  updated_at: Date
  company?: Company
  project?: Project
  client?: Client
}

export interface Payment {
  id: number
  company_id: number
  invoice_id: number
  amount: number
  payment_date: Date
  status: PaymentStatus
  method?: string
  created_at: Date
  updated_at: Date
  company?: Company
  invoice?: Invoice
}

export interface CreditNote {
  id: number
  company_id: number
  invoice_id: number
  amount: number
  reason?: string
  created_at: Date
  updated_at: Date
  company?: Company
  invoice?: Invoice
}

export interface DocumentTemplate {
  id: number
  company_id: number
  name: string
  type: string
  content: any
  created_at: Date
  updated_at: Date
  company?: Company
}

export interface Notification {
  id: number
  company_id: number
  user_id: number
  type: NotificationType
  title: string
  message: string
  read: boolean
  created_at: Date
  updated_at: Date
  company?: Company
  user?: User
}

export interface AuditLog {
   id: number
   company_id: number
   user_id: number
   action: AuditAction
   entity: string
   entity_id: number
   changes?: any
   created_at: Date
   company?: Company
   user?: User
}

export interface ConsentRecord {
   id: number
   company_id: number
   client_id?: number
   user_id?: number
   consent_type: ConsentType
   status: ConsentStatus
   granted_at?: Date
   revoked_at?: Date
   expires_at?: Date
   ip_address?: string
   user_agent?: string
   consent_text: string
   purpose: string
   data_categories?: any
   lawful_basis?: string
   third_parties?: any
   created_at: Date
   updated_at: Date
   company?: Company
   client?: Client
   user?: User
}

export interface PrivacyPolicy {
   id: number
   company_id: number
   version: string
   title: string
   content: string
   summary?: string
   effective_date: Date
   is_active: boolean
   requires_consent: boolean
   created_by: number
   created_at: Date
   updated_at: Date
   company?: Company
   creator?: User
   consent_records?: ConsentRecord[]
}

export interface DataRetentionPolicy {
   id: number
   company_id: number
   data_type: DataRetentionType
   retention_period_months: number
   description: string
   legal_basis?: string
   auto_delete: boolean
   last_cleanup_at?: Date
   is_active: boolean
   created_by: number
   created_at: Date
   updated_at: Date
   company?: Company
   creator?: User
}

// Enums
export type UserRole = 'OWNER' | 'MANAGER' | 'ESTIMATOR' | 'FOREMAN' | 'CREW' | 'ACCOUNTANT' | 'CLIENT'

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED'

export type InspectionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED'

export type EstimateStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED'

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED'

export type PurchaseOrderStatus = 'DRAFT' | 'SENT' | 'RECEIVED' | 'CANCELLED'

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE'

export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED'

export type NotificationType = 'EMAIL' | 'SMS' | 'PUSH'

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE'

export type ConsentType = 'DATA_PROCESSING' | 'PHOTO_STORAGE' | 'MARKETING_COMMUNICATIONS' | 'THIRD_PARTY_SHARING' | 'ANALYTICS_TRACKING'

export type ConsentStatus = 'GRANTED' | 'REVOKED' | 'EXPIRED' | 'PENDING'

export type DataRetentionType = 'CLIENT_DATA' | 'INSPECTION_PHOTOS' | 'FINANCIAL_RECORDS' | 'AUDIT_LOGS' | 'USER_ACTIVITY'

// API Response types
export interface ApiResponse<T> {
  data: T
  message?: string
}

export interface PaginatedApiResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ApiError {
  error: string
  details?: any
}