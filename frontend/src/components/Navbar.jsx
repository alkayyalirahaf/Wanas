import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/authState'
import { rolePath } from './rolePath'
import './Navbar.css'

const navigationLinks = [
  { label: 'الرئيسية', href: '#home' },
  { label: 'الأخصائيون', href: '#specialists' },
  { label: 'القروبات', href: '#groups' },
  { label: 'الفعاليات', href: '#events' },
  { label: 'عن ونس', href: '#about' },
]

const accountLabels = {
  member: 'حسابي',
  specialist: 'حساب المختص',
  facilitator: 'حساب الميسّر',
  admin: 'حساب المسؤول',
}

export default function Navbar() {
  const { isAuthenticated, user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const accountHref = isAuthenticated ? rolePath(user.role) : '/login'
  const accountLabel = isAuthenticated ? accountLabels[user.role] || 'حسابي' : 'ابدأ رحلتك'

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="landing-navbar" dir="rtl">
      <div className="landing-navbar-inner">
        <Link className="landing-brand" to="/" onClick={closeMenu} aria-label="ونس، الصفحة الرئيسية">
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
            {navigationLinks.map((item) => (
              <a key={item.href} href={item.href} onClick={closeMenu}>{item.label}</a>
            ))}
          </div>
          <Link className="landing-primary-cta" to={accountHref} onClick={closeMenu}>{accountLabel}<span aria-hidden="true">←</span></Link>
        </nav>
      </div>
    </header>
  )
}
