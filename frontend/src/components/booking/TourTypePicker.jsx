import { CheckCircle2, Users, UserRound } from 'lucide-react'
import { peso } from '../../lib/format'
import { TOUR_TYPES, offeredTypes, priceFor } from '../../lib/tourType'

const ICONS = { JOINERS: Users, PRIVATE: UserRound }

/**
 * Joiners or private, with the per-person price of each. Shown only when the tour offers both;
 * a tour with one type just gets a short line saying which it is.
 */
export default function TourTypePicker({ tour, schedule, value, onChange, compact = false, large = false }) {
  const offered = offeredTypes(tour)
  if (large && offered.length > 1) return <LargePicker tour={tour} schedule={schedule} value={value} onChange={onChange} offered={offered} />
  if (offered.length < 2) {
    const only = offered[0] ?? 'JOINERS'
    return (
      <p className="text-sm text-slate-600">
        <span className="font-semibold text-brand-700">{TOUR_TYPES[only].long}</span> · {TOUR_TYPES[only].hint.toLowerCase()}
      </p>
    )
  }
  return (
    <div role="radiogroup" aria-label="Tour type" className="grid grid-cols-2 gap-2">
      {offered.map((type) => {
        const Icon = ICONS[type]
        const checked = value === type
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(type)}
            className={`rounded-xl border text-left transition ${compact ? 'px-3 py-2' : 'px-4 py-3'} ${
              checked ? 'border-sea-500 bg-sea-50 ring-2 ring-sea-200' : 'border-slate-200 hover:border-sea-300'
            }`}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold text-brand-700">
              <Icon size={15} aria-hidden /> {TOUR_TYPES[type].label}
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">{peso(priceFor(tour, schedule, type))} / person</span>
            {!compact && <span className="mt-1 block text-xs text-slate-500">{TOUR_TYPES[type].hint}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** The booking form's version: two big cards that are hard to miss, with the price per person up front. */
function LargePicker({ tour, schedule, value, onChange, offered }) {
  return (
    <div role="radiogroup" aria-label="Tour type" className="grid gap-3 sm:grid-cols-2">
      {offered.map((type) => {
        const Icon = ICONS[type]
        const checked = value === type
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(type)}
            className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition sm:p-5 ${
              checked ? 'border-sea-500 bg-sea-50 shadow-md ring-4 ring-sea-100' : 'border-slate-200 bg-white hover:border-sea-300 hover:shadow-sm'
            }`}
          >
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-full ${checked ? 'bg-sea-600 text-white' : 'bg-sea-50 text-sea-700'}`}>
              <Icon size={24} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block pr-6 font-display text-lg font-bold text-brand-700">{TOUR_TYPES[type].label}</span>
              <span className="mt-0.5 block text-sm text-slate-600">{TOUR_TYPES[type].hint}</span>
              <span className="mt-2 block">
                <span className="font-display text-xl font-bold text-brand-700">{peso(priceFor(tour, schedule, type))}</span>
                <span className="text-sm text-slate-500"> / person</span>
              </span>
            </span>
            {checked && <CheckCircle2 size={22} className="absolute right-3 top-3 text-sea-600" aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}
