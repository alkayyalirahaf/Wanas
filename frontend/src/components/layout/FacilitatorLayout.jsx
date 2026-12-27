import { useDispatch, useSelector } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { logoutUser } from '../../features/auth/authSlice.js'

function FacilitatorLayout({ children }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logoutLoading, logoutError } = useSelector((state) => state.auth)

  async function handleLogout() {
    try {
      await dispatch(logoutUser()).unwrap()
      navigate('/login', { replace: true })
    } catch {
      // Redux keeps the facilitator signed in and stores the logout error.
    }
  }

  const navigationLinks = [
    { label: 'لوحة التحكم', to: '/facilitator/dashboard' },
    { label: 'قروباتي', to: '/facilitator/groups' },
    { label: 'طلبات الانضمام', to: '/facilitator/requests' },
    { label: 'فعالياتي', to: '/facilitator/events' },
    { label: 'معلومات الحساب', to: '/account/profile' },
  ]

  return (
    <div className="min-h-screen bg-wanas-cream text-wanas-ink" dir="rtl">
      <header className="border-b border-wanas-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <Link className="text-xl font-extrabold text-wanas-plum" to="/">وَنَس</Link>
            <p className="mt-1 text-sm text-wanas-muted">مساحة إدارة الميسّرين</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="font-semibold text-wanas-plum">مرحباً، {user?.name || 'ميسّر وَنس'}</p>
            <button
              className="min-h-10 rounded-lg border border-wanas-lavender bg-white px-4 text-sm font-semibold text-wanas-plum hover:border-wanas-coral hover:text-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={handleLogout}
              disabled={logoutLoading}
            >
              {logoutLoading ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
            </button>
          </div>
        </div>
        {logoutError && <p className="mx-auto max-w-7xl px-4 pb-3 text-sm text-red-700 sm:px-6" role="alert">تعذر تسجيل الخروج. حاول مرة أخرى.</p>}
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-wanas-line bg-white p-3 shadow-sm" aria-label="قائمة الميسّر">
          <nav className="flex gap-2 overflow-x-auto lg:flex-col" aria-label="التنقل في لوحة الميسّر">
            {navigationLinks.map((link) => {
              const isCurrentPage = location.pathname === link.to
                || (link.to === '/facilitator/groups' && location.pathname.startsWith('/facilitator/groups/'))
                || (link.to === '/facilitator/requests' && location.pathname.startsWith('/facilitator/requests/'))
                || (link.to === '/facilitator/events' && location.pathname.startsWith('/facilitator/events/'))

              return (
                <Link
                  className={`shrink-0 rounded-xl px-4 py-3 text-sm font-bold transition-colors lg:w-full ${isCurrentPage ? 'bg-wanas-plum text-white' : 'text-wanas-plum hover:bg-wanas-cream'}`}
                  key={link.to}
                  to={link.to}
                  aria-current={isCurrentPage ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}

export default FacilitatorLayout
