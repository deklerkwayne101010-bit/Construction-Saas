export interface User {
  id: number
  company_id: number
  name: string
  email: string
  role: UserRole
  created_at: Date
  updated_at: Date
}

export interface Company {
  id: number
  name: string
  address?: string
  phone?: string
  email?: string
  created_at: Date
  updated_at: Date
}

export type UserRole =
  | 'OWNER'
  | 'MANAGER'
  | 'ESTIMATOR'
  | 'FOREMAN'
  | 'CREW'
  | 'ACCOUNTANT'
  | 'CLIENT'

export interface AuthSession {
  user: {
    id: string
    name?: string | null
    email?: string | null
    image?: string | null
    role: string
    company_id: number
    company: Company
  }
  expires: string
}

export interface SignUpData {
  name: string
  email: string
  password: string
  companyName: string
}

export interface SignInData {
  email: string
  password: string
}