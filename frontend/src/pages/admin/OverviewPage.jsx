import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, BadgeCheck, MessageSquareWarning, BarChart3, BellRing, CalendarClock, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, MapPinned, MessageSquare, Star, Trophy, Users, Wallet } from 'lucide-react'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import { useAuth } from '../../context/auth'
import { Panel, PanelIcon, Stat } from '../../components/admin/ui'
import HeroBackdrop from '../../components/home/HeroBackdrop'
import { useSettings } from '../../context/settings'
import MonthlyChart from '../../components/admin/MonthlyChart'
import StatusBadge from '../../components/booking/StatusBadge'
import { ErrorState, Loading } from '../../components/ui/States'
import { formatDate, formatLongDate, formatTime, peso } from '../../lib/format'

function Attention({ attention }) {
  const items = [
    { n: attention.paymentClaims ?? 0, label: 'customer(s) say they paid: check and record', to: '/admin/reservations?flag=payment_claim', icon: BadgeCheck },
    { n: attention.cancelRequests ?? 0, label: 'cancellation request(s) to decide', to: '/admin/reservations?flag=cancel_request', icon: MessageSquareWarning },
    { n: attention.pendingReservations, label: 'reservation(s) waiting for confirmation', to: '/admin/reservations?status=PENDING', icon: ClipboardList },
    { n: attention.newInquiries, label: 'new inquiry(ies)', to: '/admin/inquiries', icon: MessageSquare },
    { n: attention.pendingReviews, label: 'review(s) to approve', to: '/admin/reviews?status=PENDING', icon: Star },
  ].filter((i) => i.n > 0)
  if (!items.length)
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <CheckCircle2 size={18} className="text-sea-600" aria-hidden /> Nothing needs your attention right now.
      </p>
    )
  return (
    <ul className="-mx-2 space-y-1">
      {items.map(({ n, label, to, icon: Icon }) => (
        <li key={to}>
          <Link to={to} className="group flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <Icon size={16} aria-hidden />
            </span>
            <span className="flex-1">
              <span className="font-semibold tabular-nums text-slate-900">{n}</span> {label}
            </span>
            <ChevronRight size={16} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Shortcuts on the banner, styled like the home page's closing "Plan your trip" cards. */
function QuickLinks({ pending }) {
  const links = [
    { to: '/admin/reservations?status=PENDING', icon: ClipboardList, title: 'Review reservations', text: pending > 0 ? `${pending} waiting for confirmation` : 'All caught up' },
    { to: '/admin/schedules', icon: CalendarDays, title: 'Departure calendar', text: 'Open or close dates for your tours' },
    { to: '/admin/tours/new', icon: MapPinned, title: 'Add a tour', text: 'New package with photos and prices' },
    { to: '/admin/payments', icon: Wallet, title: 'Payments', text: 'Record GCash, bank and cash payments' },
  ]
  return (
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      {links.map((a) => (
        <li key={a.to}>
          <Link
            to={a.to}
            className="group flex h-full items-center gap-2.5 rounded-2xl bg-white/10 p-3 ring-1 sm:items-start sm:gap-3 sm:p-4 ring-white/15 backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/15 hover:ring-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-300"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sea-400 text-brand-900 sm:h-10 sm:w-10">
              <a.icon size={18} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 font-display text-[13px] font-semibold leading-tight text-white sm:text-sm">
                {a.title} <ArrowRight size={14} className="text-accent-300 transition group-hover:translate-x-1" aria-hidden />
              </span>
              <span className="mt-0.5 hidden text-xs text-brand-100 sm:block">{a.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Departures listed on the overview; the rest are one click away. */
const DEPARTURES_SHOWN = 5

export default function OverviewPage() {
  usePageTitle('Admin overview')
  const { user } = useAuth()
  const { settings, loading: settingsLoading } = useSettings()
  // Same photos as the home page: the ones staff uploaded in Settings → Home page, else the built-in Palawan photos.
  const backdrop = settingsLoading && !settings ? null : (settings?.homepage?.heroBackgrounds ?? []).map((h) => (typeof h === 'string' ? h : h?.url))
  const { data, loading, error, reload } = useApi('/admin/stats')
  const [series, setSeries] = useState('bookings')

  if (loading) return <Loading className="min-h-[50vh]" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null
  const r = data.reservations

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-2xl bg-brand-900 text-white shadow-lg shadow-brand-900/20">
        <HeroBackdrop photos={backdrop} className="absolute inset-0" />
        {/* Shade the photos like the home page, so the white text stays readable on any picture */}
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950/90 via-brand-950/60 to-brand-950/25" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-brand-950/70 to-transparent" />
        <div className="relative p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sea-200 ring-1 ring-white/20">
              <BadgeCheck size={14} aria-hidden /> {formatLongDate(data.today)}
            </p>
            <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-4xl">
              Good day, <span className="text-sea-300">{user?.firstName ?? 'there'}</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-brand-100 sm:text-base">
              {r.pending > 0 ? (
                <>
                  You have <span className="font-semibold text-white">{r.pending} reservation{r.pending === 1 ? '' : 's'}</span> waiting for confirmation
                </>
              ) : (
                'All reservations are reviewed'
              )}
              {' · '}
              <span className="font-semibold text-white">{data.upcomingDepartures.length}</span> departure{data.upcomingDepartures.length === 1 ? '' : 's'} in the next 7 days.
            </p>
          </div>
          <div className="mt-6 sm:mt-8">
            <QuickLinks pending={r.pending} />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Pending reservations" value={r.pending} hint={`${r.confirmed} confirmed · ${r.total} in total`} icon={ClipboardList} tone="amber" to="/admin/reservations?status=PENDING" />
        <Stat label="Payments this month" value={peso(data.revenue.thisMonth)} hint={`${peso(data.revenue.total)} recorded in total`} icon={Wallet} tone="sea" />
        <Stat label="Outstanding balances" value={peso(data.revenue.outstanding)} hint="Active reservations not fully paid" icon={AlertCircle} tone="red" to="/admin/reservations?paymentStatus=UNPAID" />
        <Stat label="Customers" value={data.customers} hint={`${data.tourPackages.active} active tour(s) · ${data.destinations.active} destination(s)`} icon={Users} tone="brand" to="/admin/customers" />
      </div>
      <p className="mt-2 text-xs text-slate-500">{data.revenue.note}</p>

      {/* Two columns that stack on their own, so a short panel never leaves a gap beside a tall one.
          The side column comes first in the page so phones show what needs doing before the chart. */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-start-3 xl:row-start-1">
          <Panel title={<><PanelIcon icon={BellRing} />Needs attention</>}>
            <Attention attention={data.attention} />
          </Panel>

          <Panel title={<><PanelIcon icon={CalendarClock} />Next 7 days</>} padded={false} actions={<Link to="/admin/schedules" className="text-sm font-semibold text-sea-700 hover:underline">Calendar</Link>}>
            {data.upcomingDepartures.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No departures in the next 7 days.</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {data.upcomingDepartures.slice(0, DEPARTURES_SHOWN).map((s) => (
                    <li key={s.id}>
                      <Link to={`/admin/reservations?scheduleId=${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-center leading-none text-slate-700">
                          <span>
                            <span className="block text-[10px] font-semibold uppercase">{formatDate(s.departureDate, { month: 'short' })}</span>
                            <span className="block text-sm font-bold">{formatDate(s.departureDate, { day: 'numeric' })}</span>
                          </span>
                        </span>
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="block truncate font-medium text-slate-800">{s.tourPackage?.title}</span>
                          <span className="block text-xs text-slate-500">
                            {formatDate(s.departureDate, { weekday: 'short' })}
                            {s.departureTime && ` · ${formatTime(s.departureTime)}`}
                          </span>
                        </span>
                        <span className={`text-right text-xs tabular-nums ${s.reservedSlots > 0 ? 'font-semibold text-brand-700' : 'text-slate-400'}`}>{s.reservedSlots} booked</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {data.upcomingDepartures.length > DEPARTURES_SHOWN && (
                  <Link to="/admin/schedules?view=list" className="block border-t border-slate-100 px-5 py-3 text-center text-sm font-semibold text-sea-700 hover:bg-slate-50">
                    See all {data.upcomingDepartures.length} departures
                  </Link>
                )}
              </>
            )}
          </Panel>

          {data.popularPackages.length > 0 && (
            <Panel title={<><PanelIcon icon={Trophy} />Most booked tours</>} padded={false}>
              <ul className="divide-y divide-slate-100">
                {data.popularPackages.map((p) => (
                  <li key={p.tourPackage.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-800">{p.tourPackage.title}</span>
                      <span className="block text-xs text-slate-500">
                        {p.bookings} reservation(s) · {p.travelers} traveler(s)
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-brand-700">{peso(p.bookingValue)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-2 xl:col-start-1 xl:row-start-1">
          <Panel
            title={<><PanelIcon icon={BarChart3} />{series === 'bookings' ? 'Reservations per month' : 'Payments received per month (net of refunds)'}</>}
            actions={
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="group" aria-label="Chart">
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

          <Panel title={<><PanelIcon icon={ClipboardList} />Latest reservations</>} actions={<Link to="/admin/reservations" className="text-sm font-semibold text-sea-700 hover:underline">View all</Link>} padded={false}>
            {data.recentBookings.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No reservations yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recentBookings.map((b) => (
                  <li key={b.id}>
                    <Link to={`/admin/reservations/${b.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-800">
                          {b.contactName} <span className="font-normal text-slate-500">· {b.numTravelers} pax</span>
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          <span className="font-mono text-brand-700">{b.referenceNo}</span> · {b.tourPackage?.title} · {formatDate(b.travelDate)}
                        </span>
                      </span>
                      <StatusBadge status={b.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
