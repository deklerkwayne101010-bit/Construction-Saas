import { DefaultSession, DefaultUser } from "next-auth"
import { JWT, DefaultJWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      role: string
      company_id: number
      company: {
        id: number
        name: string
      }
    } & DefaultSession["user"]
  }

  interface User extends DefaultUser {
    role: string
    company_id: number
    company: {
      id: number
      name: string
    }
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    role: string
    company_id: number
    company: {
      id: number
      name: string
    }
  }
}