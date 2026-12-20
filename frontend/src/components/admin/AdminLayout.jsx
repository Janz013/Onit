import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ExternalLink, LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../../context/auth'
import { navFor } from '../../lib/adminNav'
import { Avatar } from '../layout/UserMenu'
import { Loading } from '../ui/States'
import ToastProvider from './ToastProvider'
import ConfirmProvider from './ConfirmProvider'
import NotificationBell from './NotificationBell'

function SideNav({ role, onNavigate }) {
  return (
    <nav aria-label="Admin" className="space-y-4">
      {navFor(role).map((g) => (
        <div key={g.group ?? 'main'}>
          {g.group && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-300/80">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon, end, soon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-gradient-to-r from-sea-500 to-sea-600 font-semibold text-white shadow-lg shadow-sea-900/40' : 'text-brand-100/80 hover:bg-white/[0.06] hover:text-white'}`
                  }
                >
                  {({ isActive }) => (
                    <>
                                            <Icon size={18} className={isActive ? 'text-white' : 'text-brand-300 transition group-hover:text-brand-100'} aria-hidden />
                      <span className="flex-1">{label}</span>
                      {soon && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-200">Soon</span>}
                    </>
                  )}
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
    <Link to="/admin" className="flex items-center gap-3 px-6">
      <img src="/brand/logo.jpg" alt="" className="h-9 w-9 rounded-lg bg-white object-contain p-0.5 shadow-sm ring-1 ring-white/20" />
      <span className="leading-tight">
        <span className="block font-display text-sm font-bold text-white">On-It Palawan</span>
        <span className="block text-[11px] font-medium uppercase tracking-wider text-sea-300/90">Staff dashboard</span>
      </span>
    </Link>
  )
}

/** The sidebar's contents, shared by the desktop rail and the mobile drawer. */
function Sidebar({ user, onNavigate, onLogout, top }) {
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-900 to-brand-950 py-5">
      {top ?? <Brand />}
      <div className="no-scrollbar mt-6 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <SideNav role={user?.role} onNavigate={onNavigate} />
      </div>
      <div className="mx-3 mt-2 flex items-center gap-3 rounded-xl bg-white/[0.06] p-3 ring-1 ring-white/10">
        <Link to="/admin/profile" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3" title="Profile & security">
          <Avatar user={user} className="h-9 w-9" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-white">{user?.fullName}</span>
            <span className="block text-xs text-brand-200">{user?.role === 'ADMIN' ? 'Administrator' : 'Staff'}</span>
          </span>
        </Link>
        <button type="button" onClick={onLogout} className="rounded-lg p-2 text-brand-200 transition hover:bg-white/10 hover:text-white" aria-label="Log out" title="Log out">
          <LogOut size={17} aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** "Catalogue / Tour packages" for the page being shown. */
function useSection(role, pathname) {
  let best = null
  for (const g of navFor(role))
    for (const i of g.items) {
      const hit = i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(i.to + '/')
      if (hit && (!best || i.to.length > best.item.to.length)) best = { group: g.group, item: i }
    }
  if (!best && pathname.startsWith('/admin/profile')) return { group: null, label: 'Profile & security' }
  return best ? { group: best.group === best.item.label ? null : best.group, label: best.item.label } : null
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

  const section = useSection(user?.role, pathname)

  return (
    <ToastProvider>
    <ConfirmProvider>
      <div className="min-h-screen bg-[#edf2f7]">
        <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
          <Sidebar user={user} onLogout={onLogout} />
        </aside>
        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
            <aside className="relative h-full w-72 shadow-2xl">
              <Sidebar
                user={user}
                onLogout={onLogout}
                onNavigate={() => setOpen(false)}
                top={
                  <div className="flex items-center justify-between pr-3">
                    <Brand />
                    <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-brand-100 hover:bg-white/10" aria-label="Close menu">
                      <X size={20} aria-hidden />
                    </button>
                  </div>
                }
              />
            </aside>
          </div>
        )}

        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200/70 bg-white/90 px-4 shadow-[0_1px_8px_-4px_rgba(8,36,55,0.15)] backdrop-blur-md sm:px-6">
            <button type="button" onClick={() => setOpen(true)} className="-ml-1 rounded-lg p-2 text-brand-700 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
              <Menu size={22} aria-hidden />
            </button>
            <p className="min-w-0 flex-1 truncate text-sm">
              {section?.group && <span className="text-slate-400">{section.group} <span className="mx-1.5 text-slate-300">/</span></span>}
              <span className="font-display text-[15px] font-bold text-brand-900">{section?.label}</span>
            </p>
            <NotificationBell />
            <Link to="/" className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-sea-300 hover:text-brand-700 sm:inline-flex">
              View website <ExternalLink size={13} aria-hidden />
            </Link>
            <Link to="/admin/profile" className="rounded-full p-0.5 ring-2 ring-transparent transition hover:ring-sea-200 lg:hidden" title="Profile & security">
              <Avatar user={user} />
              <span className="sr-only">Profile & security</span>
            </Link>
          </header>
          <main id="admin-main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Suspense fallback={<Loading className="min-h-[50vh]" />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </ConfirmProvider>
    </ToastProvider>
  )
}
