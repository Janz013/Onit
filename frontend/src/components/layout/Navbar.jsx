import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Container from '../ui/Container'
import { NAV_LINKS } from '../../lib/navigation'

const linkCls = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'text-accent-600' : 'text-brand-700 hover:text-sea-600'}`

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  // Close the mobile menu after navigating.
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Container className="flex h-16 items-center justify-between gap-4 lg:h-20">
        <Link to="/" className="flex shrink-0 items-center" aria-label="On-It Palawan home">
          <img src="/brand/logo-wide.jpg" alt="On-It Palawan Travel and Tours" className="h-10 w-auto lg:h-14" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link to="/track" className="px-3 py-2 text-sm font-semibold text-brand-700 hover:text-sea-600">
            Track booking
          </Link>
          <Link to="/login" className="rounded-lg border border-brand-200 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            Log in
          </Link>
          <Link to="/tours" className="rounded-lg bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700">
            Book a tour
          </Link>
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-brand-700 hover:bg-brand-50 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </Container>

      {open && (
        <nav id="mobile-menu" className="border-t border-slate-200 bg-white lg:hidden" aria-label="Mobile">
          <Container className="flex flex-col gap-1 py-4">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>
                {l.label}
              </NavLink>
            ))}
            <NavLink to="/track" className={linkCls}>
              Track booking
            </NavLink>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/login" className="rounded-lg border border-brand-200 px-4 py-2.5 text-center text-sm font-semibold text-brand-700">
                Log in
              </Link>
              <Link to="/tours" className="rounded-lg bg-accent-600 px-4 py-2.5 text-center text-sm font-semibold text-white">
                Book a tour
              </Link>
            </div>
          </Container>
        </nav>
      )}
    </header>
  )
}
