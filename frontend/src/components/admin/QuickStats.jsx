import { AlertCircle, CheckCircle2, ClipboardList, Wallet } from 'lucide-react'
import useApi from '../../hooks/useApi'
import { peso } from '../../lib/format'
import { Stat } from './ui'

/**
 * A row of coloured key numbers at the top of a list page, from the same figures as the Overview.
 * Shows nothing while loading or if the figures can't be fetched: the list below still works.
 */
export default function QuickStats({ show = ['pending', 'confirmed', 'month', 'due'] }) {
  const { data } = useApi('/admin/stats')
  if (!data?.reservations || !data?.revenue) return null
  const r = data.reservations
  const tiles = {
    pending: { label: 'Waiting for confirmation', value: r.pending, icon: ClipboardList, tone: 'amber', to: '/admin/reservations?status=PENDING' },
    confirmed: { label: 'Confirmed', value: r.confirmed, icon: CheckCircle2, tone: 'sea', to: '/admin/reservations?status=CONFIRMED' },
    month: { label: 'Received this month', value: peso(data.revenue.thisMonth), icon: Wallet, tone: 'brand', to: '/admin/payments' },
    due: { label: 'Balances due', value: peso(data.revenue.outstanding), icon: AlertCircle, tone: 'red', to: '/admin/payments?tab=due' },
  }
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {show.map((k) => (
        <Stat key={k} compact {...tiles[k]} />
      ))}
    </div>
  )
}
