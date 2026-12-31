import { useDispatch, useSelector } from 'react-redux'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { logoutUser } from '../../features/auth/authSlice.js'
import DashboardNavIcon from './DashboardNavIcon.jsx'
import NotificationBell from '../notifications/NotificationBell.jsx'

function FacilitatorLayout({ children }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { logoutLoading, logoutError } = useSelector((state) => state.auth)

  async function handleLogout() {
    try {
      await dispatch(logoutUser()).unwrap()
      navigate('/login', { replace: true })
    } catch {
      // Redux keeps the facilitator signed in and stores the logout error.
    }
  }

  const navigationLinks = [
    { label: 'لوحة التحكم', to: '/facilitator/dashboard', icon: 'dashboard' },
    { label: 'قروباتي', to: '/facilitator/groups', icon: 'groups' },
    { label: 'تقييمات المجموعات', to: '/facilitator/reviews', icon: 'reviews' },
    { label: 'طلبات الانضمام', to: '/facilitator/requests', icon: 'requests' },
    { label: 'فعالياتي', to: '/facilitator/events', icon: 'calendar' },
    { label: 'معلومات الحساب', to: '/account/profile', icon: 'profile' },
  ]

  return (
    <div className="min-h-screen bg-wanas-cream text-wanas-ink" dir="rtl">
      <header className="border-b border-wanas-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link className="grid size-11 shrink-0 place-items-center rounded-2xl bg-wanas-plum text-xl font-extrabold text-white shadow-sm" to="/" aria-label="ونس، الصفحة الرئيسية">و</Link>
            <div>
              <p className="text-lg font-extrabold text-wanas-plum">مساحة الميسّر</p>
              <p className="text-sm text-wanas-muted">إدارة القروبات وطلبات الانضمام</p>
            </div>
          </div>
          <div className="flex w-full items-center justify-end gap-3 rounded-xl bg-wanas-cream p-2 sm:w-auto sm:bg-transparent sm:p-0">
            <NotificationBell />
            <button
              className="min-h-10 rounded-xl border border-wanas-line bg-white px-4 text-sm font-semibold text-wanas-plum transition hover:border-wanas-coral hover:text-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={handleLogout}
              disabled={logoutLoading}
            >
              {logoutLoading ? 'جارٍ الخروج…' : 'تسجيل الخروج'}
            </button>
          </div>
        </div>
        {logoutError && <p className="mx-auto max-w-7xl px-4 pb-3 text-sm text-red-700 sm:px-6 lg:px-8" role="alert">تعذر تسجيل الخروج. حاول مرة أخرى.</p>}
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 sm:py-7 lg:grid-cols-[250px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit rounded-2xl border border-wanas-line bg-white p-3 shadow-sm" aria-label="قائمة الميسّر">
          <p className="mb-2 px-3 pt-2 text-xs font-bold text-wanas-muted">التنقل</p>
          <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1" aria-label="التنقل في لوحة الميسّر">
            {navigationLinks.map((link) => (
              <NavLink
                className={({ isActive }) => `flex min-h-12 items-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition-colors ${isActive ? 'bg-wanas-plum text-white shadow-sm' : 'text-wanas-plum hover:bg-wanas-cream'}`}
                key={link.to}
                to={link.to}
                end={link.to === '/facilitator/dashboard' || link.to === '/account/profile'}
              >
                <DashboardNavIcon name={link.icon} />
                <span>{link.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}

export default FacilitatorLayout
