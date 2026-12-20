import { Users, UserRound } from 'lucide-react'
import { peso } from '../../lib/format'
import { TOUR_TYPES, offeredTypes, priceFor } from '../../lib/tourType'

const ICONS = { JOINERS: Users, PRIVATE: UserRound }

/**
 * Joiners or private, with the per-person price of each. Shown only when the tour offers both;
 * a tour with one type just gets a short line saying which it is.
 */
export default function TourTypePicker({ tour, schedule, value, onChange, compact = false }) {
  const offered = offeredTypes(tour)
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
