import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authState'
import { rolePath } from './rolePath'
import '../styles/components/Navbar.css'

const navigationLinks = [
  { label: 'الرئيسية', href: '/' },
  { label: 'الأخصائيون', href: '/specialists' },
  { label: 'القروبات', href: '/groups' },
  { label: 'الفعاليات', href: '/events' },
  { label: 'عن ونس', href: '#about' },
]

const memberNavigationLinks = [
  { label: 'الرئيسية', href: '/' },
  { label: 'الأخصائيون', href: '/specialists' },
  { label: 'استكشف المجموعات', href: '/groups' },
  { label: 'الفعاليات', href: '/events' },
  { label: 'المساعد الذكي', href: '#assistant' },
]

const accountLabels = {
  member: 'حسابي',
  specialist: 'حساب المختص',
  facilitator: 'حساب الميسّر',
  admin: 'حساب المسؤول',
}

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountMenuLocation, setAccountMenuLocation] = useState(null)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const accountMenuRef = useRef(null)
  const accountMenuOpen = accountMenuLocation === location.key
  const isMember = isAuthenticated && user.role === 'member'
  const homeHref = isAuthenticated ? rolePath(user.role) : '/'
  const visibleLinks = isMember ? memberNavigationLinks : navigationLinks
  const accountHref = isAuthenticated ? '/account/profile' : '/login'
  const accountLabel = isAuthenticated ? accountLabels[user.role] || 'حسابي' : 'ابدأ رحلتك'
  const memberAccountLinks = user?.role === 'member' ? [
    { label: 'تفاصيل حسابي', href: accountHref },
    { label: 'مجموعاتي', href: '/account/member/groups' },
    { label: 'فعالياتي', href: `${rolePath('member')}#my-events` },
    { label: 'حجوزاتي', href: '/account/member/bookings' },
  ] : [{ label: 'تفاصيل حسابي', href: accountHref }]

  function getNavigationTarget(item) {
    if (item.href.startsWith('/')) return item.href
    if (location.pathname === '/') return item.href
    if (isMember && ['#specialists', '#events', '#assistant'].includes(item.href)) {
      return `${rolePath(user.role)}${item.href}`
    }
    return `/${item.href}`
  }

  function closeMenu() {
    setMenuOpen(false)
    setAccountMenuLocation(null)
  }

  useEffect(() => {
    if (!accountMenuOpen) return undefined

    function closeOnOutsideClick(event) {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuLocation(null)
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') setAccountMenuLocation(null)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountMenuOpen])

  async function handleLogout() {
    setLogoutLoading(true)
    try {
      await logout()
    } catch {
      // The existing logout flow clears the local session even if the API is unavailable.
    } finally {
      closeMenu()
      navigate('/', { replace: true })
      setLogoutLoading(false)
    }
  }

  return (
    <header className="landing-navbar" dir="rtl">
      <div className="landing-navbar-inner">
        <Link className="landing-brand" to={homeHref} onClick={closeMenu} aria-label="ونس، الصفحة الرئيسية">
          <span className="landing-brand-mark" aria-hidden="true">و</span>
          <span>وَنَس</span>
        </Link>

        <button
          className="navbar-menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="landing-navigation"
          aria-label={menuOpen ? 'إغلاق قائمة التنقل' : 'فتح قائمة التنقل'}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span></span><span></span><span></span>
        </button>

        <nav id="landing-navigation" className={`landing-navigation${menuOpen ? ' is-open' : ''}`} aria-label="التنقل الرئيسي">
          <div className="landing-navigation-links">
            {visibleLinks.map((item) => (
              <Link key={item.href} to={item.href === '/' ? homeHref : getNavigationTarget(item)} onClick={closeMenu}>{item.label}</Link>
            ))}
          </div>
          {isAuthenticated ? (
            <div className="navbar-account-menu" ref={accountMenuRef}>
              <button
                className="navbar-account-trigger"
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAccountMenuLocation(accountMenuOpen ? null : location.key)}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 20c.7-3.4 3.1-5.2 7-5.2s6.3 1.8 7 5.2" />
                </svg>
                <span>{accountLabel}</span>
                <span className="account-menu-chevron" aria-hidden="true">⌄</span>
              </button>
              {accountMenuOpen && (
                <div className="navbar-account-dropdown" role="menu">
                  {memberAccountLinks.map((item) => <Link key={item.href} to={item.href} role="menuitem" onClick={closeMenu}>{item.label}</Link>)}
                  <button type="button" role="menuitem" onClick={handleLogout} disabled={logoutLoading}>
                    {logoutLoading ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link className="landing-primary-cta" to={accountHref} onClick={closeMenu}>{accountLabel}<span aria-hidden="true">←</span></Link>
          )}
        </nav>
      </div>
    </header>
  )
}
