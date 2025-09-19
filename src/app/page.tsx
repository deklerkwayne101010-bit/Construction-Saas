import { getSession } from "@/lib/session"
import { redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default async function Home() {
  const session = await getSession()

  if (session) {
    redirect('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-center min-h-screen py-12">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
              Construction SaaS
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-2xl">
              Streamline your construction projects with our comprehensive management platform.
              Multi-tenant, secure, and built for construction teams.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <Card>
              <CardHeader>
                <CardTitle>Project Management</CardTitle>
                <CardDescription>
                  Manage projects, tasks, and timelines efficiently
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Team Collaboration</CardTitle>
                <CardDescription>
                  Coordinate with your team across all project phases
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Multi-Tenant Security</CardTitle>
                <CardDescription>
                  Secure data isolation between companies
                </CardDescription>
              </CardHeader>
            </Card>
          </div>

          <div className="flex gap-4">
            <Button asChild size="lg">
              <a href="/auth/signup">Get Started</a>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a href="/auth/signin">Sign In</a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
