import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ExternalLink, LogOut, Menu, UserCog, X } from 'lucide-react'
import { useAuth } from '../../context/auth'
import { navFor } from '../../lib/adminNav'
import { Avatar } from '../layout/UserMenu'
import { Loading } from '../ui/States'
import ToastProvider from './ToastProvider'
import NotificationBell from './NotificationBell'

function SideNav({ role, onNavigate }) {
  return (
    <nav aria-label="Admin" className="space-y-6">
      {navFor(role).map((g) => (
        <div key={g.group ?? 'main'}>
          {g.group && <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-brand-300">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon, end, soon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/10 text-white' : 'text-brand-100 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon size={18} aria-hidden /> <span className="flex-1">{label}</span>
                  {soon && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-200">Soon</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <Link to="/admin" className="flex items-center gap-3 px-3">
      <img src="/brand/logo.jpg" alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-0.5" />
      <span className="leading-tight">
        <span className="block font-display text-sm font-bold text-white">On-It Palawan</span>
        <span className="block text-xs text-brand-200">Staff dashboard</span>
      </span>
    </Link>
  )
}

/** Shell for every /admin page: sidebar (drawer on small screens), top bar, toasts. */
export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    window.scrollTo?.(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const onLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-slate-100">
        <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto bg-brand-800 py-5 lg:flex">
          <Brand />
          <div className="mt-8 flex-1 px-3">
            <SideNav role={user?.role} />
          </div>
        </aside>
        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 bg-brand-950/50" onClick={() => setOpen(false)} aria-hidden />
            <aside className="relative flex h-full w-72 flex-col overflow-y-auto bg-brand-800 py-5">
              <div className="flex items-center justify-between pr-3">
                <Brand />
                <button type="button" onClick={() => setOpen(false)} className="rounded p-2 text-white" aria-label="Close menu">
                  <X size={20} aria-hidden />
                </button>
              </div>
              <div className="mt-6 px-3">
                <SideNav role={user?.role} onNavigate={() => setOpen(false)} />
              </div>
            </aside>
          </div>
        )}

        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-brand-700 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
              <Menu size={22} aria-hidden />
            </button>
            <div className="flex-1" />
            <NotificationBell />
            <Link to="/" className="hidden items-center gap-1 text-sm font-medium text-slate-600 hover:text-brand-700 sm:inline-flex">
              View website <ExternalLink size={14} aria-hidden />
            </Link>
            <Link to="/admin/profile" className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100" title="Profile & security">
              <Avatar user={user} />
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-sm font-semibold text-brand-700">{user?.fullName}</span>
                <span className="block text-xs text-slate-500">{user?.role === 'ADMIN' ? 'Administrator' : 'Staff'}</span>
              </span>
              <UserCog size={16} className="text-slate-400 md:hidden" aria-hidden />
            </Link>
            <button type="button" onClick={onLogout} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-accent-700">
              <LogOut size={16} aria-hidden /> <span className="hidden sm:inline">Log out</span>
            </button>
          </header>
          <main id="admin-main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
            <Suspense fallback={<Loading className="min-h-[50vh]" />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
