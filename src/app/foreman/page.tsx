import { MobileForemanLayout } from '@/components/mobile/mobile-foreman-layout'
import { ForemanDashboard } from '@/components/mobile/foreman-dashboard'

export default function ForemanPage() {
  return (
    <MobileForemanLayout>
      <ForemanDashboard />
    </MobileForemanLayout>
  )
}