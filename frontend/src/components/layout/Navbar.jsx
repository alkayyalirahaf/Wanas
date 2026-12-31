import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { logoutUser } from '../../features/auth/authSlice.js'
import NotificationBell from '../notifications/NotificationBell.jsx'

const links = [
  { label: 'الرئيسية', to: '/' },
  { label: 'الأخصائيون', to: '/#specialists' },
  { label: 'المجموعات', to: '/#groups' },
  { label: 'الفعاليات', to: '/#events' },
  { label: 'عن ونس', to: '/#about' },
]

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user, isAuthenticated, logoutLoading, logoutError } = useSelector((state) => state.auth)

  const accountLabels = {
    member: 'حسابي',
    specialist: 'حساب المختص',
    facilitator: 'حساب الميسّر',
    admin: 'حساب المسؤول',
  }

  const accountLabel = accountLabels[user?.role] || 'حسابي'
  const accountPath = '/account/profile'
  const accountLinks = user?.role === 'member'
    ? [
        { label: 'معلومات الحساب', to: '/account/profile' },
        { label: 'مجموعاتي', to: '/account/member/groups' },
        { label: 'فعالياتي', to: '/account/member/events' },
        { label: 'حجوزاتي', to: '/account/member/bookings' },
      ]
    : user?.role === 'facilitator'
      ? [
          { label: 'لوحة تحكم الميسر', to: '/facilitator/dashboard' },
          { label: 'معلومات الحساب', to: '/account/profile' },
        ]
      : user?.role === 'specialist'
        ? [
            { label: 'لوحة تحكم المختص', to: '/specialist/dashboard' },
            { label: 'معلومات الحساب', to: '/account/profile' },
          ]
    : [{ label: 'معلومات الحساب', to: accountPath }]
  const visibleLinks = isAuthenticated && user?.role === 'member'
    ? [...links, { label: 'المساعد الذكي', to: '/ai-assistant' }]
    : links

  function closeMenu() {
    setMenuOpen(false)
    setAccountMenuOpen(false)
  }

  async function handleLogout() {
    try {
      await dispatch(logoutUser()).unwrap()
      closeMenu()
      navigate('/', { replace: true })
    } catch {
      // Redux keeps the user signed in and stores the logout error.
    }
  }

  return (
    <header className="sticky top-0 z-10 w-full border-b border-wanas-beige bg-wanas-cream text-wanas-ink" dir="rtl">
      <div className="mx-auto flex min-h-[72px] w-[calc(100%_-_44px)] max-w-[1240px] items-center justify-between gap-[18px] min-[481px]:w-[calc(100%_-_44px)] min-[901px]:min-h-[82px] min-[901px]:gap-[34px] max-[480px]:min-h-[66px] max-[480px]:w-[calc(100%_-_32px)]">
        <Link
          className="inline-flex shrink-0 items-center gap-2.5 text-[21px] font-extrabold text-wanas-plum no-underline max-[480px]:text-[19px]"
          to="/"
          onClick={closeMenu}
          aria-label="ونس، الصفحة الرئيسية"
        >
          <span
            className="grid size-9 place-items-center rounded-full border border-wanas-beige bg-[#fffdf9] font-[Georgia,serif] text-[22px] text-wanas-coral max-[480px]:size-8"
            aria-hidden="true"
          >
            و
          </span>
          وَنَس
        </Link>
        <button
          className="flex size-[42px] cursor-pointer flex-col items-center justify-center gap-[5px] rounded border border-wanas-lavender bg-[#fffdf9] min-[901px]:hidden"
          type="button"
          aria-label="قائمة التنقل"
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="h-0.5 w-[18px] rounded-sm bg-wanas-plum"></span>
          <span className="h-0.5 w-[18px] rounded-sm bg-wanas-plum"></span>
          <span className="h-0.5 w-[18px] rounded-sm bg-wanas-plum"></span>
        </button>
        <nav
          id="public-navigation"
          className={`${menuOpen ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col items-stretch gap-[17px] border-b border-wanas-beige bg-wanas-cream px-[22px] py-4 shadow-[0_12px_24px_rgb(48_43_50_/_10%)] min-[901px]:static min-[901px]:flex min-[901px]:flex-1 min-[901px]:flex-row min-[901px]:items-center min-[901px]:justify-between min-[901px]:gap-[26px] min-[901px]:border-0 min-[901px]:bg-transparent min-[901px]:p-0 min-[901px]:shadow-none`}
          aria-label="التنقل الرئيسي"
        >
          <div className="flex flex-col items-stretch min-[901px]:flex-row min-[901px]:items-center min-[901px]:gap-[clamp(17px,2.1vw,30px)]">
            {visibleLinks.map((link) => (
              <Link
                className="border-b border-[#eee5d9] px-0.5 py-3 text-[14px] font-semibold whitespace-nowrap text-[#625966] no-underline transition-colors hover:text-wanas-coral min-[901px]:border-0 min-[901px]:p-0"
                key={link.to}
                to={link.to}
                onClick={closeMenu}
              >
                {link.label}
              </Link>
            ))}
          </div>
          {isAuthenticated && accountPath ? (
            <div className="relative max-[900px]:w-full">
              <button
                className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded border border-wanas-plum bg-wanas-plum px-[19px] text-[13px] font-bold whitespace-nowrap text-[#fffaf4] transition-colors hover:border-wanas-coral hover:bg-wanas-coral"
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAccountMenuOpen(!accountMenuOpen)}
              >
                {accountLabel}
                <span aria-hidden="true">⌄</span>
              </button>
              {accountMenuOpen && (
                <div className="absolute top-full right-0 z-20 mt-2 flex w-full min-w-52 flex-col rounded-xl border border-wanas-line bg-white p-2 shadow-lg min-[901px]:w-60">
                  {accountLinks.map((link) => (
                    <Link
                      className="rounded-lg px-3 py-2.5 text-sm font-semibold text-wanas-plum hover:bg-wanas-cream"
                      key={link.to}
                      to={link.to}
                      onClick={closeMenu}
                    >
                      {link.label}
                    </Link>
                  ))}
                  {logoutError && <p className="px-3 py-2 text-xs text-red-700" role="alert">تعذر تسجيل الخروج. حاول مرة أخرى.</p>}
                  <button
                    className="rounded-lg px-3 py-2.5 text-right text-sm font-semibold text-wanas-plum hover:bg-wanas-cream disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                  >
                    {logoutLoading ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-3.5 rounded border border-wanas-plum bg-wanas-plum px-[19px] text-[13px] font-bold whitespace-nowrap text-[#fffaf4] no-underline transition-colors hover:border-wanas-coral hover:bg-wanas-coral max-[900px]:w-full"
              to="/login"
              onClick={closeMenu}
            >
              تسجيل الدخول
              <span className="text-[17px]" aria-hidden="true">←</span>
            </Link>
          )}
        </nav>
        {isAuthenticated && <NotificationBell />}
      </div>
    </header>
  )
}

export default Navbar
