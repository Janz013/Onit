import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarX, ChevronLeft, ChevronRight, Users, X } from 'lucide-react'
import api from '../../lib/api'
import useApi from '../../hooks/useApi'
import { useToast } from '../../context/toast'
import { addDaysYmd, todayYmd } from '../../lib/dates'
import { formatTime } from '../../lib/format'
import { ErrorState } from '../ui/States'
import { Btn } from './ui'
import FilterSelect from './FilterSelect'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}
const longDate = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

/** What one day looks like for a single tour: open / closed / cancelled / none. */
function dayState(rows) {
  if (rows.some((r) => r.status === 'OPEN')) return 'open'
  if (rows.some((r) => r.status === 'CLOSED')) return 'closed'
  if (rows.some((r) => r.status === 'CANCELLED')) return 'cancelled'
  if (rows.some((r) => r.status === 'COMPLETED')) return 'completed'
  return 'none'
}

const CELL = {
  open: 'border-accent-200 bg-accent-50/70 hover:border-accent-400',
  closed: 'border-slate-200 bg-[repeating-linear-gradient(135deg,#f1f5f9_0_6px,#e2e8f0_6px_12px)] hover:border-slate-400',
  cancelled: 'border-rose-200 bg-rose-50 hover:border-rose-300',
  completed: 'border-slate-200 bg-slate-50',
  none: 'border-dashed border-slate-200 bg-white hover:border-slate-400',
  mixed: 'border-amber-200 bg-amber-50/70 hover:border-amber-400',
}
const LABEL = { open: 'Open', closed: 'Closed', cancelled: 'Cancelled', completed: 'Done', none: 'Not offered' }
const LABEL_TONE = { open: 'text-accent-700', closed: 'text-slate-500', cancelled: 'text-rose-700', completed: 'text-slate-400', none: 'text-slate-400', mixed: 'text-amber-700' }

/**
 * Month calendar for switching departure dates on and off. Daily tours are open every day automatically;
 * staff select days (click, or shift-click for a range) and mark them available or unavailable.
 * With "All tours" the change applies to every active tour (e.g. a typhoon or a holiday).
 */
export default function AvailabilityCalendar({ tours }) {
  const { notify } = useToast()
  const today = todayYmd()
  const [tourId, setTourId] = useState('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState([])
  const [anchor, setAnchor] = useState(null)
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useApi('/admin/schedules/calendar', { month, ...(tourId && { tourPackageId: tourId }) })
  const activeTours = tours ?? []

  const byDate = useMemo(() => {
    const m = new Map()
    for (const r of data ?? []) m.set(r.date, [...(m.get(r.date) ?? []), r])
    return m
  }, [data])

  // Grid: blank cells before the 1st, then every day of the month.
  const days = useMemo(() => {
    const first = `${month}-01`
    const lead = new Date(`${first}T00:00:00`).getDay()
    const out = Array.from({ length: lead }, () => null)
    for (let d = first; d.startsWith(month); d = addDaysYmd(d, 1)) out.push(d)
    return out
  }, [month])

  const summary = (ymd) => {
    const rows = byDate.get(ymd) ?? []
    const travelers = rows.reduce((n, r) => n + (r.status === 'OPEN' || r.status === 'CLOSED' ? r.travelers : 0), 0)
    const reservations = rows.reduce((n, r) => n + r.reservations, 0)
    if (tourId) return { state: dayState(rows), rows, travelers, reservations, time: rows.find((r) => r.status === 'OPEN')?.departureTime }
    const open = new Set(rows.filter((r) => r.status === 'OPEN').map((r) => r.tourPackageId)).size
    const total = activeTours.length
    const state = open === 0 ? (rows.some((r) => r.status === 'CLOSED') ? 'closed' : 'none') : open >= total ? 'open' : 'mixed'
    return { state, rows, travelers, reservations, open, total }
  }

  const changeView = (fn) => {
    fn()
    setSelected([])
    setAnchor(null)
  }

  const pick = (ymd, e) => {
    if (ymd <= today) return
    if (e.shiftKey && anchor) {
      const [a, b] = anchor < ymd ? [anchor, ymd] : [ymd, anchor]
      const range = []
      for (let d = a; d <= b; d = addDaysYmd(d, 1)) if (d > today) range.push(d)
      setSelected((s) => [...new Set([...s, ...range])].sort())
    } else {
      setSelected((s) => (s.includes(ymd) ? s.filter((d) => d !== ymd) : [...s, ymd].sort()))
    }
    setAnchor(ymd)
  }

  const apply = async (available) => {
    if (!selected.length) return
    const scope = tourId ? activeTours.find((t) => String(t.id) === tourId)?.title ?? 'this tour' : 'every active tour'
    if (!available && !tourId && !window.confirm(`Close ${selected.length} date(s) for ${scope}? Existing reservations stay; no new ones can be made on those days.`)) return
    setBusy(true)
    try {
      const res = await api.post('/admin/schedules/availability', { tourPackageId: tourId ? Number(tourId) : null, dates: selected, available })
      const { withReservations } = res.data.data
      notify(
        `${selected.length} date(s) marked ${available ? 'available' : 'unavailable'} for ${scope}.` +
          (withReservations ? ` ${withReservations} of them already had reservations: those stay, contact the guests if the trip will not run.` : ''),
      )
      setSelected([])
      setAnchor(null)
      reload()
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const single = selected.length === 1 ? summary(selected[0]) : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <FilterSelect label="Tour" allLabel="All tours" value={tourId} onChange={(v) => changeView(() => setTourId(v))} options={activeTours.map((t) => ({ value: String(t.id), label: t.title }))} />
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => changeView(() => setMonth((m) => shiftMonth(m, -1)))} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700" aria-label="Previous month">
            <ChevronLeft size={18} aria-hidden />
          </button>
          <p className="w-40 text-center text-sm font-semibold text-slate-800" aria-live="polite">
            {monthLabel(month)}
          </p>
          <button type="button" onClick={() => changeView(() => setMonth((m) => shiftMonth(m, 1)))} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700" aria-label="Next month">
            <ChevronRight size={18} aria-hidden />
          </button>
          {month !== today.slice(0, 7) && (
            <Btn variant="ghost" size="sm" onClick={() => changeView(() => setMonth(today.slice(0, 7)))}>
              This month
            </Btn>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pt-4 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><span className={`h-3.5 w-3.5 rounded border ${CELL.open}`} aria-hidden /> Open for booking</span>
        {!tourId && <span className="flex items-center gap-1.5"><span className={`h-3.5 w-3.5 rounded border ${CELL.mixed}`} aria-hidden /> Some tours closed</span>}
        <span className="flex items-center gap-1.5"><span className={`h-3.5 w-3.5 rounded border ${CELL.closed}`} aria-hidden /> Closed</span>
        <span className="flex items-center gap-1.5"><span className={`h-3.5 w-3.5 rounded border ${CELL.none}`} aria-hidden /> Not offered</span>
        <span className="ml-auto text-slate-500">Click days to select them (Shift+click for a range).</span>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} className="my-8" />
      ) : (
        <div className={`p-4 transition-opacity ${loading ? 'opacity-50' : ''}`}>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label={`Departures in ${monthLabel(month)}`}>
            {WEEKDAYS.map((w) => (
              <p key={w} className="pb-1 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span className="sm:hidden">{w[0]}</span>
                <span className="hidden sm:inline">{w}</span>
              </p>
            ))}
            {days.map((ymd, i) => {
              if (!ymd) return <span key={`b${i}`} aria-hidden />
              const s = summary(ymd)
              const past = ymd <= today
              const isSel = selected.includes(ymd)
              const label = tourId ? LABEL[s.state] : s.state === 'mixed' ? `${s.open} of ${s.total} open` : s.state === 'open' ? 'All open' : LABEL[s.state]
              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={(e) => pick(ymd, e)}
                  disabled={past}
                  aria-pressed={isSel}
                  aria-label={`${longDate(ymd)}: ${label}${s.reservations ? `, ${s.reservations} reservation(s)` : ''}`}
                  className={`relative flex min-h-[4.25rem] flex-col items-start rounded-lg border p-1.5 text-left transition sm:min-h-[5.5rem] sm:p-2 ${CELL[s.state]} ${past ? 'cursor-default opacity-45 saturate-50' : ''} ${isSel ? 'ring-2 ring-sea-500 ring-offset-1' : ''}`}
                >
                  <span className={`text-sm font-semibold ${ymd === today ? 'grid h-6 w-6 place-items-center rounded-full bg-brand-700 text-white' : 'text-slate-800'}`}>{Number(ymd.slice(8))}</span>
                  {!(past && s.state === 'none') && <span className={`mt-auto hidden text-[11px] font-semibold leading-tight sm:block ${LABEL_TONE[s.state]}`}>{label}</span>}
                  {tourId && s.state === 'open' && s.time && <span className="hidden text-[11px] text-slate-500 sm:block">{formatTime(s.time)}</span>}
                  {s.travelers > 0 && (
                    <span className="absolute right-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-brand-700 px-1.5 py-0.5 text-[10px] font-semibold text-white" title={`${s.reservations} reservation(s), ${s.travelers} traveler(s)`}>
                      <Users size={10} aria-hidden /> {s.travelers}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className={`sticky bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur transition ${selected.length ? '' : 'hidden'}`}>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold text-slate-800">
            {selected.length === 1 ? longDate(selected[0]) : `${selected.length} days selected`}
            <span className="ml-2 font-normal text-slate-500">{tourId ? 'for this tour' : 'for all tours'}</span>
          </p>
          {single?.reservations > 0 && (
            <Link to={`/admin/reservations?travelFrom=${selected[0]}&travelTo=${selected[0]}${tourId ? `&tourPackageId=${tourId}` : ''}`} className="text-sm font-semibold text-sea-700 hover:underline">
              See {single.reservations} reservation(s)
            </Link>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <Btn variant="ghost" size="sm" onClick={() => setSelected([])} disabled={busy}>
              <X size={14} aria-hidden /> Clear
            </Btn>
            <Btn variant="outline" onClick={() => apply(false)} disabled={busy}>
              <CalendarX size={16} aria-hidden /> Mark unavailable
            </Btn>
            <Btn variant="accent" onClick={() => apply(true)} disabled={busy}>
              <CalendarCheck size={16} aria-hidden /> Mark available
            </Btn>
          </div>
        </div>
      </div>
    </div>
  )
}
