import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import SpecialistsSection from '../components/SpecialistsSection'
import GroupsSection from '../components/GroupsSection'
import EventsSection from '../components/EventsSection'
import { useAuth } from '../context/authState'
import { rolePath } from '../components/rolePath'
import './LandingPage.css'

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth()
  const accountPath = isAuthenticated ? rolePath(user.role) : '/register'

  return (
    <div className="landing-page" dir="rtl" lang="ar">
      <Navbar />
      <main>
        <section className="landing-hero" id="home">
          <div className="landing-hero-image-wrap">
            <img className="landing-hero-image" src="/images/hero-support.jpg" alt="مختصة تستمع إلى سيدة خلال جلسة دعم" />
            <span className="hero-image-caption">مساحة آمنة للإصغاء والتواصل</span>
          </div>
          <div className="landing-hero-copy">
            <span className="landing-kicker"><span className="kicker-dot"></span> وَنَس · دعم يشبهك</span>
            <h1>كل رحلة تصبح<br /><em>أخفّ حين نشاركها.</em></h1>
            <p>اكتشف دعماً مهنياً ومجتمعات قريبة من تجربتك. هنا تجد من يصغي إليك، ويمشي إلى جانبك، على وتيرتك.</p>
            <div className="landing-hero-actions">
              <Link className="button-plum" to={accountPath}>{isAuthenticated ? 'الانتقال إلى حسابك' : 'ابدأ رحلتك'}<span aria-hidden="true">←</span></Link>
              <a className="button-text" href="#specialists">استكشف مساحات الدعم <span aria-hidden="true">↓</span></a>
            </div>
            <div className="hero-values"><span>إصغاء باحترام</span><i></i><span>مجتمع داعم</span><i></i><span>خطوات على وتيرتك</span></div>
          </div>
          <span className="hero-orbit orbit-one" aria-hidden="true"></span>
          <span className="hero-orbit orbit-two" aria-hidden="true"></span>
        </section>

        <div className="landing-main-content">
          <SpecialistsSection />
          <GroupsSection />
          <EventsSection />

          <section className="about-section" id="about">
            <div className="about-image-frame">
              <img src="/images/about-community.jpg" alt="مجموعة تتشارك لحظة اجتماعية دافئة" loading="lazy" />
              <div className="about-image-label"><span>وَنَس</span><small>مساحة تجمعنا</small></div>
            </div>
            <div className="about-copy">
              <span className="section-kicker">عن وَنَس</span>
              <h2>لأن طلب الدعم<br /><em>خطوة تستحق الترحيب.</em></h2>
              <p>وَنَس مساحة عربية تجمع الأشخاص مع مختصين معتمدين ومجتمعات مساندة. وُجدت لتقريب الدعم وجعله أكثر سهولة ودفئاً، ولتذكّرنا أن المشاركة باحترام قد تجعل الطريق أقل وحدة.</p>
              <div className="about-principles">
                <div><span>١</span><p><strong>مساحة تراعيك</strong><small>نتعامل مع تجارب الناس بتقدير وخصوصية.</small></p></div>
                <div><span>٢</span><p><strong>دعم متكامل</strong><small>مساندة الأقران تكمل دور الرعاية المهنية.</small></p></div>
              </div>
            </div>
          </section>

          <section className="assistant-section" id="assistant">
            <div className="assistant-illustration" aria-hidden="true">
              <div className="assistant-sun"></div>
              <div className="assistant-bubble bubble-one">أبحث عن مساحة دعم</div>
              <div className="assistant-bubble bubble-two">لديك خيارات مناسبة</div>
              <div className="assistant-orb">و</div>
              <span className="assistant-spark spark-one">✳</span><span className="assistant-spark spark-two">✳</span>
            </div>
            <div className="assistant-copy">
              <span className="section-kicker">مساعد وَنَس الذكي</span>
              <h2>ابدأ بسؤال،<br /><em>واكتشف ما يناسبك.</em></h2>
              <p>يساعدك المساعد على استكشاف الأخصائيين ومجموعات الدعم والفعاليات المناسبة لما تبحث عنه.</p>
              <p className="assistant-note">يتطلب استخدام المساعد تسجيل الدخول إلى حسابك. واجهة المحادثة ليست جزءاً من صفحة التعريف هذه.</p>
              <Link className="button-plum assistant-cta" to={isAuthenticated ? rolePath(user.role) : '/login'}>{isAuthenticated ? 'الانتقال إلى حسابك' : 'سجّل الدخول لاستخدام المساعد'}<span aria-hidden="true">←</span></Link>
            </div>
          </section>
        </div>
      </main>
      <footer className="landing-footer">
        <div className="footer-brand-block">
          <Link className="footer-brand" to="/"><span className="footer-brand-mark">و</span> وَنَس</Link>
          <p>مساحة عربية للدعم المهني ومساندة الأقران، حيث تجد من يصغي إليك.</p>
        </div>
        <div className="footer-column"><h3>استكشف</h3><a href="#home">الرئيسية</a><a href="#specialists">الأخصائيون</a><a href="#groups">القروبات</a><a href="#events">الفعاليات</a><a href="#about">عن وَنَس</a></div>
        <div className="footer-column"><h3>حسابك</h3><Link to="/register">إنشاء حساب</Link><Link to="/login">تسجيل الدخول</Link><a href="#assistant">مساعد وَنَس</a></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} وَنَس. جميع الحقوق محفوظة.</span><span>رعاية · مجتمع · تواصل</span></div>
      </footer>
    </div>
  )
}
