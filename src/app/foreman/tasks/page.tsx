import { MobileForemanLayout } from '@/components/mobile/mobile-foreman-layout'
import { TaskManagement } from '@/components/mobile/task-management'

export default function TasksPage() {
  return (
    <MobileForemanLayout>
      <TaskManagement />
    </MobileForemanLayout>
  )
}