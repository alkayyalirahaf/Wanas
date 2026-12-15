import { Link } from 'react-router-dom'
import '../styles/components/Footer.css'

const navigationLinks = [
  { label: 'الرئيسية', to: '/' },
  { label: 'الأخصائيون', to: '/#specialists' },
  { label: 'المجموعات', to: '/groups' },
  { label: 'الفعاليات', to: '/#events' },
]

export default function Footer() {
  return (
    <footer className="wanas-footer" dir="rtl" lang="ar">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link className="footer-brand" to="/">
            <span className="footer-brand-mark" aria-hidden="true">و</span>
            <span>وَنَس</span>
          </Link>
          <p>لأن المشاركة بتخفّف ثقل التجربة، يجمع وَنس أشخاصًا يمرّون بتحديات متشابهة، ليجدوا في الحديث والتواصل والمساندة شعورًا بأنهم ليسوا وحدهم</p>
        </div>

        <nav className="footer-column" aria-label="روابط سريعة">
          <h2>روابط سريعة</h2>
          {navigationLinks.map((item) => <Link key={item.to} to={item.to}>{item.label}</Link>)}
        </nav>

        <div className="footer-column">
          <h2>حسابك</h2>
          <Link to="/register">إنشاء حساب</Link>
          <Link to="/login">تسجيل الدخول</Link>
        </div>

        <div className="footer-column footer-contact">
          <h2>تواصل معنا</h2>
          <p>بيانات التواصل الرسمية ستُضاف هنا لاحقاً.</p>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} وَنَس. جميع الحقوق محفوظة.</span>
        <span>رعاية · مجتمع · تواصل</span>
      </div>
    </footer>
  )
}
