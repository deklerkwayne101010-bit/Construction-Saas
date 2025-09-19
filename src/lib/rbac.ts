export type UserRole = 'OWNER' | 'MANAGER' | 'ESTIMATOR' | 'FOREMAN' | 'CREW' | 'ACCOUNTANT' | 'CLIENT'

export const ROLE_PERMISSIONS = {
  OWNER: [
    'manage_company',
    'manage_users',
    'manage_projects',
    'manage_clients',
    'manage_sites',
    'manage_estimates',
    'manage_invoices',
    'manage_inventory',
    'manage_suppliers',
    'manage_materials',
    'manage_inspections',
    'manage_schedules',
    'manage_tasks',
    'manage_timesheets',
    'manage_purchase_orders',
    'view_reports',
    'manage_settings'
  ],
  MANAGER: [
    'manage_projects',
    'manage_clients',
    'manage_sites',
    'manage_estimates',
    'manage_invoices',
    'manage_inspections',
    'manage_schedules',
    'manage_tasks',
    'manage_timesheets',
    'manage_purchase_orders',
    'manage_suppliers',
    'manage_materials',
    'view_reports'
  ],
  ESTIMATOR: [
    'manage_estimates',
    'view_projects',
    'view_clients',
    'view_sites',
    'manage_inspections'
  ],
  FOREMAN: [
    'manage_tasks',
    'manage_timesheets',
    'manage_inspections',
    'view_projects',
    'view_sites',
    'view_schedules',
    'update_progress'
  ],
  CREW: [
    'view_tasks',
    'view_schedules',
    'update_task_status',
    'manage_timesheets'
  ],
  ACCOUNTANT: [
    'manage_invoices',
    'manage_payments',
    'manage_purchase_orders',
    'manage_suppliers',
    'manage_materials',
    'view_reports'
  ],
  CLIENT: [
    'view_own_projects',
    'view_own_sites',
    'view_own_invoices',
    'view_own_estimates'
  ]
} as const

export function hasPermission(userRole: UserRole, permission: string): boolean {
  const rolePermissions = ROLE_PERMISSIONS[userRole]
  return rolePermissions ? (rolePermissions as readonly string[]).includes(permission) : false
}

export function hasAnyPermission(userRole: UserRole, permissions: string[]): boolean {
  return permissions.some(permission => hasPermission(userRole, permission))
}

export function hasAllPermissions(userRole: UserRole, permissions: string[]): boolean {
  return permissions.every(permission => hasPermission(userRole, permission))
}

export function canManageUsers(userRole: UserRole): boolean {
  return ['OWNER', 'MANAGER'].includes(userRole)
}

export function canManageProjects(userRole: UserRole): boolean {
  return ['OWNER', 'MANAGER', 'ESTIMATOR'].includes(userRole)
}

export function canViewReports(userRole: UserRole): boolean {
  return ['OWNER', 'MANAGER', 'ACCOUNTANT'].includes(userRole)
}

export function isAdminRole(userRole: UserRole): boolean {
  return ['OWNER', 'MANAGER'].includes(userRole)
}

export function isWorkerRole(userRole: UserRole): boolean {
  return ['ESTIMATOR', 'FOREMAN', 'CREW'].includes(userRole)
}