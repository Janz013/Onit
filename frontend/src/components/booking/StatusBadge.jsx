import { BOOKING_STATUS, PAYMENT_STATUS } from '../../lib/bookingStatus'

const TONES = {
  amber: 'bg-amber-100 text-amber-800 ring-amber-200',
  sea: 'bg-sea-100 text-sea-800 ring-sea-200',
  red: 'bg-accent-100 text-accent-800 ring-accent-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  brand: 'bg-brand-100 text-brand-800 ring-brand-200',
}

export default function StatusBadge({ status, kind = 'booking', className = '' }) {
  const info = (kind === 'payment' ? PAYMENT_STATUS : BOOKING_STATUS)[status] ?? { label: status, tone: 'slate' }
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ${TONES[info.tone]} ${className}`}>{info.label}</span>
}
