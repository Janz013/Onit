import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, SearchX, X } from 'lucide-react'

export function AdminHeader({ title, subtitle, back, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1 rounded-md text-xs font-semibold text-slate-500 transition hover:text-sea-700">
            <ChevronLeft size={15} aria-hidden /> {back.label}
          </Link>
        )}
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-brand-900 sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, className = '', padded = true }) {
  return (
    <section className={`admin-card overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          {title && <h2 className="font-sans text-[15px] font-bold text-brand-900">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

const TONES = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  sea: 'bg-sea-50 text-sea-800 ring-sea-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-800 ring-rose-200',
  brand: 'bg-brand-50 text-brand-800 ring-brand-200',
}
const DOTS = { slate: 'bg-slate-400', sea: 'bg-sea-500', amber: 'bg-amber-500', red: 'bg-rose-500', brand: 'bg-brand-500' }
export function Badge({ tone = 'slate', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOTS[tone]}`} aria-hidden />
      {children}
    </span>
  )
}


/** Coloured stat tiles: a soft tint of the tone, a solid icon badge and a matching top stripe. */
const STAT_TONE = {
  amber: { tile: 'from-amber-50', icon: 'bg-amber-500 shadow-amber-500/30', bar: 'bg-amber-400' },
  sea: { tile: 'from-sea-50', icon: 'bg-sea-500 shadow-sea-500/30', bar: 'bg-sea-400' },
  red: { tile: 'from-rose-50', icon: 'bg-rose-500 shadow-rose-500/30', bar: 'bg-rose-400' },
  brand: { tile: 'from-brand-50', icon: 'bg-brand-600 shadow-brand-600/30', bar: 'bg-brand-500' },
  slate: { tile: 'from-slate-100', icon: 'bg-slate-500 shadow-slate-500/30', bar: 'bg-slate-400' },
}

/** A key number: label, value and a short note. Links somewhere when `to` is given. */
export function Stat({ label, value, hint, icon: Icon, tone = 'brand', to, compact = false }) {
  const t = STAT_TONE[tone] ?? STAT_TONE.slate
  const body = (
    <div className={`admin-card relative flex h-full flex-col overflow-hidden bg-gradient-to-br ${t.tile} to-white to-70% ${compact ? 'p-4' : 'p-5'} transition ${to ? 'group-hover:-translate-y-0.5 group-hover:shadow-lg' : ''}`}>
      <span className={`absolute inset-x-0 top-0 h-1 ${t.bar}`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{label}</p>
        {Icon && (
          <span className={`grid shrink-0 place-items-center rounded-xl text-white shadow-md ${compact ? 'h-9 w-9' : 'h-10 w-10'} ${t.icon}`}>
            <Icon size={compact ? 17 : 19} aria-hidden />
          </span>
        )}
      </div>
      <p className={`mt-1 font-display font-extrabold ${compact ? 'text-2xl' : 'text-3xl'} leading-none tracking-tight text-brand-900 tabular-nums`}>{value}</p>
      {hint && <p className="mt-2.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
  return to ? <Link to={to} className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-sea-500">{body}</Link> : body
}

/** Small icon before a panel heading. */
export function PanelIcon({ icon: Icon }) {
  return <Icon size={16} className="mr-2 inline-block align-[-3px] text-slate-400" aria-hidden />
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
      <div className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`relative max-h-[92vh] w-full ${width} overflow-y-auto rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id={titleId} className="font-sans text-base font-semibold text-slate-900">
            {title}
          </h2>
          <button type="button" data-close onClick={onClose} className="rounded p-1 text-slate-400 hover:text-brand-700" aria-label="Close">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

export function Btn({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) {
  const v = {
    primary: 'bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-md shadow-brand-700/20 hover:from-brand-700 hover:to-brand-800',
    accent: 'bg-accent-600 text-white shadow-sm hover:bg-accent-700',
    sea: 'bg-sea-600 text-white shadow-sm hover:bg-sea-700',
    outline: 'border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50',
    danger: 'border border-rose-200 bg-white text-rose-700 shadow-sm hover:bg-rose-50',
    dangerSolid: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
    ghost: 'text-brand-700 hover:bg-slate-100',
  }[variant]
  const s = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2.5 text-sm' }[size]
  return <button type={type} className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${v} ${s} ${className}`} {...props} />
}

export function BtnLink({ to, variant = 'primary', className = '', children }) {
  const v = { primary: 'bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-md shadow-brand-700/20 hover:from-brand-700 hover:to-brand-800', outline: 'border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50' }[variant]
  return (
    <Link to={to} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${v} ${className}`}>
      {children}
    </Link>
  )
}

/**
 * "Nothing found" under a filtered list, with a way out: when a search or filter is on, a button
 * clears them (everything in the address except the tab). `keep`: other address values to keep.
 */
export function NoResults({ children, keep = ['tab'] }) {
  const [sp, setSp] = useSearchParams()
  const filtered = [...sp.entries()].some(([k, v]) => v && !keep.includes(k) && k !== 'page')
  const clear = () => setSp((prev) => new URLSearchParams([...prev.entries()].filter(([k]) => keep.includes(k))))
  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      <SearchX size={28} className="text-slate-300" aria-hidden />
      <p className="max-w-md text-sm text-slate-500">{children}</p>
      {filtered && (
        <Btn variant="outline" size="sm" onClick={clear}>
          <X size={14} aria-hidden /> Clear search and filters
        </Btn>
      )}
    </div>
  )
}

/** The row's main action: an element marked data-row-action, else the row's first link. */
const rowTarget = (tr) => tr.querySelector('[data-row-action]') ?? tr.querySelector('a[href]')

/** Clicking anywhere on a row opens it, not just the (sometimes tiny) name link. */
function openRow(e) {
  if (e.button !== 0 || e.target.closest('a, button, input, select, textarea, label, summary, [role="button"], [role="menu"]')) return
  if (window.getSelection?.()?.toString()) return // the user is selecting text
  const tr = e.target.closest('tbody > tr')
  const target = tr && rowTarget(tr)
  if (!target) return
  if ((e.ctrlKey || e.metaKey) && target.href) return window.open(target.href, '_blank', 'noopener')
  target.click()
}

/** Table wrapper that scrolls sideways on small screens. */
export function Table({ head, children, empty, caption }) {
  const ref = useRef(null)
  const labels = head.map((h) => (typeof h === 'string' ? h : typeof h?.label === 'string' ? h.label : ''))
  // On phones each row becomes a card; every cell shows its column name (see .rtable in index.css).
  useLayoutEffect(() => {
    ref.current?.querySelectorAll('tbody > tr').forEach((tr) => {
      ;[...tr.children].forEach((td, i) => td.setAttribute('data-label', labels[i] ?? ''))
      tr.classList.toggle('cursor-pointer', Boolean(rowTarget(tr)))
    })
  })
  return (
    <div className="overflow-x-auto">
      <table ref={ref} onClick={openRow} className="rtable w-full text-left text-sm sm:min-w-[640px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-y border-brand-100 bg-brand-50 text-[11px] uppercase tracking-wider text-brand-600">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className={`px-4 py-3 font-bold ${h?.className ?? ''}`}>
                {h?.label ?? h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 [&>tr]:transition-colors [&>tr:hover]:bg-sea-50/50">{children}</tbody>
      </table>
      {empty}
    </div>
  )
}
