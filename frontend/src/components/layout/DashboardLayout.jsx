import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { logoutUser } from '../../features/auth/authSlice'
import NotificationBell from '../notifications/NotificationBell.jsx'

function DashboardLayout({ children }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const { logoutLoading, error } = useSelector(
    (state) => state.auth
  )

  async function handleLogout() {
    try {
      await dispatch(logoutUser()).unwrap()
      navigate('/login', { replace: true })
    } catch {
      // The error is stored in Redux.
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-wanas-cream text-wanas-ink">
      <header className="flex flex-col items-end gap-2 border-b border-wanas-line px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
        <NotificationBell />
        <button
          type="button"
          onClick={handleLogout}
          disabled={logoutLoading}
          className="min-h-11 cursor-pointer rounded-lg border border-wanas-lavender bg-white px-5 text-sm font-semibold text-wanas-plum hover:border-wanas-coral hover:text-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
        >
          {logoutLoading ? 'جاري تسجيل الخروج...' : 'تسجيل الخروج'}
        </button>
        </div>

        {error && (
          <p className="text-sm text-red-600">
            {error}
          </p>
        )}
      </header>

      <main className="p-4 sm:p-6">{children}</main>
    </div>
  )
}

export default DashboardLayout