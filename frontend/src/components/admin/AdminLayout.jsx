import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { logoutAdmin } from '../../features/auth/authSlice.js'
import NotificationBell from '../notifications/NotificationBell.jsx'

const links = [
  ['/admin/dashboard', 'لوحة المعلومات', '◫'],
  ['/admin/users', 'المستخدمون', '♙'],
  ['/admin/specialist-applications', 'طلبات المختصين', '✦'],
  ['/admin/facilitator-applications', 'طلبات الميسّرين', '◎'],
  ['/admin/groups', 'المجموعات', '▦'],
  ['/admin/events', 'الفعاليات', '◷'],
  ['/admin/payments', 'المدفوعات', '◇'],
  ['/admin/reports', 'البلاغات', '⚑'],
  ['/admin/reviews', 'إدارة التقييمات', '★'],
  ['/admin/profile', 'الملف الشخصي', '♙'],
]

function AdminLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { logoutLoading, logoutError } = useSelector((state) => state.auth)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const update = (event) => setDesktop(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  async function signOut() {
    try {
      await dispatch(logoutAdmin()).unwrap()
      navigate('/admin/login', { replace: true })
    } catch {
      // Keep the current session visible when the server did not log out.
    }
  }

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-wanas-cream text-wanas-ink">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-wanas-line bg-white px-4 lg:hidden">
        <button type="button" className="rounded-lg border border-wanas-line px-3 py-2 text-wanas-plum" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>القائمة</button>
        <strong className="text-wanas-plum">وَنَس · الإدارة</strong>
        {!desktop && <NotificationBell />}
      </header>
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className={`${menuOpen ? 'block' : 'hidden'} fixed inset-y-16 right-0 z-30 w-64 border-l border-wanas-line bg-white p-4 lg:sticky lg:top-0 lg:block lg:h-screen`}>
          <div className="mb-6 hidden border-b border-wanas-line pb-5 text-xl font-extrabold text-wanas-plum lg:block">وَنَس <span className="text-sm font-medium text-wanas-muted">الإدارة</span></div>
          {desktop && <div className="mb-3 flex justify-end"><NotificationBell align="right" /></div>}
          <nav className="space-y-1" aria-label="تنقل الإدارة">
            {links.map(([to, label, icon]) => <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${isActive ? 'bg-[#f4eef3] text-wanas-plum' : 'text-wanas-muted hover:bg-wanas-cream hover:text-wanas-plum'}`}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}
          </nav>
          <div className="mt-6 border-t border-wanas-line pt-4">
            {logoutError && <p className="mb-2 text-xs text-red-700" role="alert">{logoutError}</p>}
            <button type="button" disabled={logoutLoading} onClick={signOut} className="min-h-11 w-full rounded-lg border border-wanas-lavender px-3 text-sm font-bold text-wanas-plum disabled:opacity-60">{logoutLoading ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}</button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">{children}</main>
      </div>
    </div>
  )
}

export default AdminLayout
