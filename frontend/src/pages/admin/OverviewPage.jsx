import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CalendarClock, ClipboardList, MessageSquare, Package, Star, Users, Wallet } from 'lucide-react'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import { useAuth } from '../../context/auth'
import { AdminHeader, Panel, Stat } from '../../components/admin/ui'
import MonthlyChart from '../../components/admin/MonthlyChart'
import StatusBadge from '../../components/booking/StatusBadge'
import { ErrorState, Loading } from '../../components/ui/States'
import { formatDate, formatLongDate, formatTime, peso } from '../../lib/format'

function Attention({ attention }) {
  const items = [
    { n: attention.pendingReservations, label: 'reservation(s) waiting for confirmation', to: '/admin/reservations?status=PENDING', icon: ClipboardList },
    { n: attention.newInquiries, label: 'new inquiry(ies)', to: '/admin/inquiries', icon: MessageSquare },
    { n: attention.pendingReviews, label: 'review(s) to approve', to: '/admin/reviews?status=PENDING', icon: Star },
  ].filter((i) => i.n > 0)
  if (!items.length) return <p className="text-sm text-slate-500">Nothing needs your attention right now.</p>
  return (
    <ul className="space-y-2">
      {items.map(({ n, label, to, icon: Icon }) => (
        <li key={to}>
          <Link to={to} className="flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100">
            <Icon size={18} aria-hidden /> <span className="font-bold">{n}</span> {label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function OverviewPage() {
  usePageTitle('Admin overview')
  const { user } = useAuth()
  const { data, loading, error, reload } = useApi('/admin/stats')
  const [series, setSeries] = useState('bookings')

  if (loading) return <Loading className="min-h-[50vh]" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null
  const r = data.reservations

  return (
    <>
      <AdminHeader title={`Good day, ${user?.firstName ?? 'there'}`} subtitle={`Today is ${formatLongDate(data.today)}.`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Pending reservations" value={r.pending} hint={`${r.confirmed} confirmed · ${r.total} in total`} icon={ClipboardList} tone="amber" to="/admin/reservations?status=PENDING" />
        <Stat label="Payments this month" value={peso(data.revenue.thisMonth)} hint={`${peso(data.revenue.total)} recorded in total`} icon={Wallet} tone="sea" />
        <Stat label="Outstanding balances" value={peso(data.revenue.outstanding)} hint="Active reservations not fully paid" icon={AlertCircle} tone="red" to="/admin/reservations?paymentStatus=UNPAID" />
        <Stat label="Customers" value={data.customers} hint={`${data.tourPackages.active} active tour(s) · ${data.destinations.active} destination(s)`} icon={Users} tone="brand" to="/admin/customers" />
      </div>
      <p className="mt-2 text-xs text-slate-500">{data.revenue.note}</p>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Needs attention">
          <Attention attention={data.attention} />
        </Panel>
        <Panel
          className="xl:col-span-2"
          title={series === 'bookings' ? 'Reservations per month' : 'Payments received per month (net of refunds)'}
          actions={
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold" role="group" aria-label="Chart">
              {[
                ['bookings', 'Reservations'],
                ['revenue', 'Payments'],
              ].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={series === k} onClick={() => setSeries(k)} className={`rounded-md px-3 py-1 ${series === k ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'}`}>
                  {l}
                </button>
              ))}
            </div>
          }
        >
          {series === 'bookings' ? (
            <MonthlyChart data={data.monthly} valueKey="bookings" label="Reservations" integer />
          ) : (
            <MonthlyChart data={data.monthly} valueKey="revenue" label="Payments" format={(v) => peso(Math.round(v))} />
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Latest reservations" actions={<Link to="/admin/reservations" className="text-sm font-semibold text-sea-700 hover:underline">View all</Link>} padded={false}>
          {data.recentBookings.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No reservations yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentBookings.map((b) => (
                <li key={b.id}>
                  <Link to={`/admin/reservations/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50">
                    <span className="w-full font-mono text-sm font-semibold text-brand-700 sm:w-40">{b.referenceNo}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-medium text-slate-800">{b.contactName}</span>
                      <span className="text-slate-500">
                        {' '}
                        · {b.tourPackage?.title} · {formatDate(b.travelDate)} · {b.numTravelers} pax
                      </span>
                    </span>
                    <StatusBadge status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Departures in the next 7 days" padded={false} actions={<Link to="/admin/schedules" className="text-sm font-semibold text-sea-700 hover:underline">Schedules</Link>}>
          {data.upcomingDepartures.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No departures in the next 7 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.upcomingDepartures.map((s) => (
                <li key={s.id}>
                  <Link to={`/admin/reservations?scheduleId=${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <CalendarClock size={18} className="shrink-0 text-sea-600" aria-hidden />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-medium text-slate-800">
                        {formatDate(s.departureDate, { weekday: 'short', month: 'short', day: 'numeric' })}
                        {s.departureTime && ` · ${formatTime(s.departureTime)}`}
                      </span>
                      <span className="block truncate text-xs text-slate-500">{s.tourPackage?.title}</span>
                    </span>
                    <span className="text-right text-xs tabular-nums text-slate-600">
                      <span className="block font-semibold text-brand-700">{s.reservedSlots} booked</span>
                      {s.overCapacityBy > 0 ? <span className="font-semibold text-accent-700">{s.overCapacityBy} over</span> : `${s.availableSlots} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {data.popularPackages.length > 0 && (
        <Panel className="mt-6" title="Most booked tours" padded={false}>
          <ul className="divide-y divide-slate-100">
            {data.popularPackages.map((p) => (
              <li key={p.tourPackage.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm">
                <Package size={18} className="text-sea-600" aria-hidden />
                <span className="flex-1 font-medium text-slate-800">{p.tourPackage.title}</span>
                <span className="tabular-nums text-slate-600">{p.bookings} reservation(s)</span>
                <span className="tabular-nums text-slate-600">{p.travelers} traveler(s)</span>
                <span className="w-28 text-right font-semibold tabular-nums text-brand-700">{peso(p.bookingValue)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
