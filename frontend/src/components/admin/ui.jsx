import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, X } from 'lucide-react'

export function AdminHeader({ title, subtitle, back, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-sea-700 hover:underline">
            <ChevronLeft size={16} aria-hidden /> {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, className = '', padded = true }) {
  return (
    <section className={`rounded-2xl bg-white ring-1 ring-slate-200 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          {title && <h2 className="text-base font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

const TONES = {
  slate: 'bg-slate-100 text-slate-700',
  sea: 'bg-sea-100 text-sea-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-accent-100 text-accent-800',
  brand: 'bg-brand-100 text-brand-800',
}
export function Badge({ tone = 'slate', children }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
}


export function Stat({ label, value, hint, icon: Icon, tone = 'brand', to }) {
  const body = (
    <div className="flex items-start justify-between gap-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200 transition hover:ring-sea-300">
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold text-brand-700">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && (
        <span className={`rounded-xl p-2.5 ${TONES[tone]}`}>
          <Icon size={20} aria-hidden />
        </span>
      )}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

/** Accessible modal: focus moves in, Escape closes, focus returns to the opener. */
export function Modal({ title, onClose, children, footer, size = 'md' }) {
  const titleId = useId()
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    const opener = document.activeElement
    const first = ref.current?.querySelector('input:not([type=hidden]), select, textarea, button:not([data-close])')
    ;(first ?? ref.current)?.focus()
    const onKey = (e) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [])
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }[size]
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-brand-950/50" onClick={onClose} aria-hidden />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`relative max-h-[92vh] w-full ${width} overflow-y-auto rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <button type="button" data-close onClick={onClose} className="rounded p-1 text-slate-400 hover:text-brand-700" aria-label="Close">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function Btn({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) {
  const v = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800',
    accent: 'bg-accent-600 text-white hover:bg-accent-700',
    sea: 'bg-sea-600 text-white hover:bg-sea-700',
    outline: 'border border-slate-200 bg-white text-brand-700 hover:bg-slate-50',
    danger: 'border border-accent-200 bg-white text-accent-700 hover:bg-accent-50',
    ghost: 'text-brand-700 hover:bg-slate-100',
  }[variant]
  const s = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm' }[size]
  return <button type={type} className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${v} ${s} ${className}`} {...props} />
}

export function BtnLink({ to, variant = 'primary', className = '', children }) {
  const v = { primary: 'bg-brand-700 text-white hover:bg-brand-800', outline: 'border border-slate-200 bg-white text-brand-700 hover:bg-slate-50' }[variant]
  return (
    <Link to={to} className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${v} ${className}`}>
      {children}
    </Link>
  )
}

/** Table wrapper that scrolls sideways on small screens. */
export function Table({ head, children, empty, caption }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className={`px-4 py-3 font-semibold ${h?.className ?? ''}`}>
                {h?.label ?? h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {empty}
    </div>
  )
}
