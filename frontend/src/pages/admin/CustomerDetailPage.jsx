import { Link, useSearchParams } from 'react-router-dom'
import { Mail, Phone } from 'lucide-react'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import { AdminHeader, Panel, Stat, Table } from '../../components/admin/ui'
import StatusBadge from '../../components/booking/StatusBadge'
import { ErrorState, Loading } from '../../components/ui/States'
import AdminNotFound from './AdminNotFound'
import { formatDate, peso } from '../../lib/format'

export default function CustomerDetailPage() {
  const [sp] = useSearchParams()
  const email = sp.get('email') ?? ''
  const { data: c, loading, error, reload } = useApi(email ? '/admin/customers/detail' : null, { email })
  usePageTitle(c?.name ?? 'Customer')
  if (!email || error?.status === 404 || error?.status === 422) return <AdminNotFound what="customer" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading || !c) return <Loading className="min-h-[50vh]" />
  const travelers = c.bookings.filter((b) => !['CANCELLED', 'REJECTED'].includes(b.status)).reduce((n, b) => n + b.numTravelers, 0)
  return (
    <>
      <AdminHeader back={{ to: '/admin/customers', label: 'All customers' }} title={c.name} />
      <div className="mb-6 flex flex-wrap gap-4 text-sm">
        <a href={`mailto:${c.email}`} className="inline-flex items-center gap-2 text-sea-700 hover:underline">
          <Mail size={16} aria-hidden /> {c.email}
        </a>
        {c.phone && (
          <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 text-sea-700 hover:underline">
            <Phone size={16} aria-hidden /> {c.phone}
          </a>
        )}
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Reservations" value={c.bookingCount} />
        <Stat label="Travelers (not cancelled)" value={travelers} />
        <Stat label="Total paid" value={peso(c.totalPaid)} />
      </div>
      <Panel title="Reservations" padded={false}>
        <Table caption="Reservations from this customer" head={['Reference', 'Tour', 'Travel date', { label: 'Pax', className: 'text-right' }, { label: 'Total', className: 'text-right' }, { label: 'Balance', className: 'text-right' }, 'Status', 'Payment']}>
          {c.bookings.map((b) => (
            <tr key={b.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link to={`/admin/reservations/${b.id}`} className="whitespace-nowrap font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                  {b.referenceNo}
                </Link>
              </td>
              <td className="px-4 py-3">{b.tourPackage?.title}</td>
              <td className="px-4 py-3">{formatDate(b.travelDate)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{b.numTravelers}</td>
              <td className="px-4 py-3 text-right tabular-nums">{peso(b.totalAmount)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{peso(b.balance)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={b.status} />
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={b.paymentStatus} kind="payment" />
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
