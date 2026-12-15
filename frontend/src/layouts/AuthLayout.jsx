import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { useAuth } from '../context/authState'

export default function AuthLayout({ children, eyebrow = 'قد يصنع الدعم فرقاً.' }) {
  const { isAuthenticated } = useAuth()

  return (
    <>
      {isAuthenticated && <Navbar />}
      <div className="auth-shell" dir="rtl" lang="ar">
        {!isAuthenticated && <header className="site-header">
          <Link className="brand" to="/" aria-label="الصفحة الرئيسية لمنصة ونس"><span className="brand-mark">و</span> وَنَس</Link>
          <span className="header-note">مساحة تشعر فيها بأنك مفهوم</span>
        </header>}
        <section className="auth-content">
          <div className="welcome-panel">
            <div className="welcome-copy">
              <span className="eyebrow">وَنَس · دعم وتواصل</span>
              <h1>مساحتك لتشعر<br />بالدعم <em>والطمأنينة.</em></h1>
              <p>{eyebrow}</p>
            </div>
            <div className="welcome-note"><span className="note-symbol">✳</span><span>خطوة صغيرة في كل مرة.<br /><strong>لك مكان بيننا.</strong></span></div>
          </div>
          <div className="form-panel">{children}</div>
        </section>
      </div>
      <Footer />
    </>
  )
}
