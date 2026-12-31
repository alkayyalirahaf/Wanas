import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import SpecialistsSection from '../components/landing/SpecialistsSection.jsx'
import GroupsSection from '../components/landing/GroupsSection.jsx'
import EventsSection from '../components/landing/EventsSection.jsx'
import api from '../services/axios.js'

function Home() {
  const { hash, key } = useLocation()
  const { initialized, isAuthenticated, user } = useSelector((state) => state.auth)
  const [facilitatorApplication, setFacilitatorApplication] = useState(null)
  const [applicationLoading, setApplicationLoading] = useState(true)
  const [applicationError, setApplicationError] = useState(false)

  useLayoutEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return

    const header = target.closest('.public-layout')?.querySelector('header')
    function alignSection() {
      const offset = (header?.getBoundingClientRect().height || 0) + 12
      const top = window.scrollY + target.getBoundingClientRect().top - offset
      window.scrollTo({ top, behavior: 'instant' })
    }

    alignSection()
    // Landing cards load asynchronously and can move the target after navigation.
    const observer = new ResizeObserver(alignSection)
    const main = target.closest('main')
    if (main) observer.observe(main)
    const stopFollowing = () => observer.disconnect()
    const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    inputs.forEach((event) => window.addEventListener(event, stopFollowing, { passive: true }))
    return () => {
      observer.disconnect()
      inputs.forEach((event) => window.removeEventListener(event, stopFollowing))
    }
  }, [hash, key])

  useEffect(() => {
    if (!initialized || !isAuthenticated || user?.role !== 'member') return

    let isCurrent = true

    async function loadFacilitatorApplication() {
      try {
        const response = await api.get('/my-facilitator-application')
        if (isCurrent) setFacilitatorApplication(response.data?.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setFacilitatorApplication(null)
        } else {
          setApplicationError(true)
        }
      } finally {
        if (isCurrent) setApplicationLoading(false)
      }
    }

    loadFacilitatorApplication()

    return () => {
      isCurrent = false
    }
  }, [initialized, isAuthenticated, user?.role])

  return (
    <PublicLayout>
      <div className="min-h-screen overflow-hidden bg-[#fffdf9] text-wanas-ink">
        <main>
          <section className="relative isolate flex min-h-[550px] items-center justify-center gap-[clamp(38px,7vw,100px)] bg-wanas-cream px-[max(24px,calc((100vw_-_1240px)/2))] py-16 max-[1000px]:gap-[45px] max-[720px]:min-h-0 max-[720px]:flex-col max-[720px]:items-stretch max-[720px]:gap-[35px] max-[720px]:px-6 max-[720px]:pt-[45px] max-[720px]:pb-[54px] max-[480px]:px-[19px]" id="home">
            <div className="relative z-1 order-2 max-w-[600px] flex-[1_1_52%] max-[720px]:order-1 max-[720px]:mx-auto max-[720px]:w-full max-[720px]:max-w-[620px] max-[720px]:flex-auto">
              <img className="block h-[clamp(330px,40vw,440px)] w-full rounded-[4px_4px_120px_4px] object-cover shadow-[16px_16px_0_var(--beige)] max-[720px]:h-[clamp(260px,58vw,380px)] max-[720px]:rounded-[4px_4px_78px_4px] max-[720px]:shadow-[10px_10px_0_var(--beige)]" src="/images/hero-support.jpg" alt="مختصة تستمع إلى سيدة خلال جلسة دعم" />
              <span className="absolute right-[-20px] bottom-6 bg-wanas-plum px-[17px] py-3 text-[12px] font-semibold text-[#fffaf4] max-[720px]:right-[-7px] max-[720px]:bottom-4">مساحة آمنة للإصغاء والتواصل</span>
            </div>
            <div className="relative z-2 order-1 max-w-[545px] flex-[1_1_48%] max-[720px]:order-2 max-[720px]:mx-auto max-[720px]:w-full max-[720px]:max-w-[620px] max-[720px]:flex-auto">
              <span className="text-[13px] font-bold text-wanas-coral"><span className="me-[7px] inline-block h-[7px] w-[7px] rounded-full bg-wanas-coral align-[1px]"></span> وَنَس · دعم يشبهك</span>
              <h1 className="mt-[18px] mb-[15px] text-[clamp(42px,5.4vw,68px)] leading-[1.28] font-extrabold text-wanas-plum max-[720px]:text-[clamp(39px,10vw,56px)]">كل رحلة تصبح<br /><em className="text-wanas-coral not-italic">أخفّ حين نشاركها</em></h1>
              <p className="m-0 max-w-[455px] text-[17px] leading-[1.9] text-wanas-muted max-[720px]:text-[15px]">مكان يجمعك بأشخاص يفهمونك، ومجموعات داعمة، وأخصائيين يساعدونك على المضي بخطوات تناسبك.</p>
              <div className="mt-[27px] flex flex-wrap items-center gap-[23px] max-[480px]:flex-col max-[480px]:items-stretch max-[480px]:gap-[15px]">
                {initialized && !isAuthenticated && <Link className="inline-flex min-h-[48px] items-center justify-center gap-5 rounded-[3px] border border-wanas-plum bg-wanas-plum px-5 text-[14px] font-bold text-[#fffaf4] no-underline transition-colors duration-150 hover:border-wanas-coral hover:bg-wanas-coral max-[480px]:justify-between" to="/register">ابدأ رحلتك<span className="text-[18px]" aria-hidden="true">←</span></Link>}
                <a className="inline-flex items-center gap-[10px] text-[13px] font-bold text-wanas-plum no-underline hover:text-wanas-coral max-[480px]:min-h-[38px]" href="#groups">استكشف المجموعات <span aria-hidden="true">↓</span></a>
              </div>
              <div className="mt-[31px] flex flex-wrap items-center gap-[11px] text-[11px] text-[#817984] max-[480px]:gap-[7px] max-[480px]:text-[9px]"><span>إصغاء باحترام</span><i className="h-1 w-1 rounded-full bg-wanas-lavender"></i><span>مجتمع داعم</span><i className="h-1 w-1 rounded-full bg-wanas-lavender"></i><span>خطوات على وتيرتك</span></div>
            </div>
            <span className="pointer-events-none absolute -top-[100px] right-[-105px] -z-1 h-[190px] w-[190px] rounded-full border border-wanas-lavender/35" aria-hidden="true"></span><span className="pointer-events-none absolute -bottom-[77px] left-[4%] -z-1 h-[112px] w-[112px] rounded-full border border-wanas-coral/28" aria-hidden="true"></span>
          </section>
          {initialized && isAuthenticated && user?.role === 'member' && (
            <section className="mx-auto mt-6 w-[min(100%_-_48px,1240px)] rounded-3xl bg-wanas-plum p-6 text-white shadow-lg sm:mt-8 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8 lg:p-10 max-[720px]:w-[min(100%_-_40px,560px)] max-[480px]:w-[min(100%_-_32px,420px)]" aria-labelledby="facilitator-application-heading">
              <div className="max-w-2xl">
                <p className="mb-2 text-sm font-bold text-wanas-beige">مساحة للمساندة والعطاء</p>
                <h2 id="facilitator-application-heading" className="text-2xl leading-tight font-bold sm:text-3xl">كن جزءًا من التغيير في وَنس</h2>
                <p className="mt-3 leading-8 text-white/85">هل ترغب في مساعدة أشخاص يمرّون بتجارب مشابهة من خلال تيسير مجموعات الدعم؟</p>
                {applicationLoading && <p className="mt-3 text-sm text-white/75" role="status">جارٍ التحقق من حالة طلبك…</p>}
                {!applicationLoading && facilitatorApplication?.status === 'Pending' && <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-wanas-beige" role="status">طلبك قيد المراجعة. سنحدّثك عند صدور القرار، ولا حاجة لإرسال طلب آخر الآن.</p>}
                {!applicationLoading && facilitatorApplication?.status === 'Rejected' && <div className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-wanas-beige"><p>تم رفض طلبك السابق. يمكنك مراجعة السبب وإعادة التقديم.</p>{facilitatorApplication.reason && <p className="mt-1"><strong>سبب الرفض: </strong>{facilitatorApplication.reason}</p>}</div>}
                {!applicationLoading && facilitatorApplication?.status === 'Approved' && <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-[#D9EAD9]" role="status">تمت الموافقة على طلبك، وأصبح دور حسابك ميسّراً في وَنس.</p>}
                {!applicationLoading && applicationError && <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-wanas-beige" role="alert">تعذر التحقق من حالة الطلب حالياً. يمكنك فتح صفحة الطلب للاطلاع عليها.</p>}
              </div>
              <Link className="mt-5 inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-wanas-beige px-5 py-3 font-bold text-wanas-plum transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:mt-0" to="/account/member/facilitator-application">
                {facilitatorApplication?.status === 'Pending' ? 'متابعة حالة الطلب' : facilitatorApplication?.status === 'Approved' ? 'عرض حالة الموافقة' : 'قدّم طلبًا لتصبح ميسّرًا'}
                <span aria-hidden="true">←</span>
              </Link>
            </section>
          )}
          <div className="mx-auto w-[min(100%_-_48px,1240px)] max-[720px]:w-[min(100%_-_40px,560px)] max-[480px]:w-[min(100%_-_32px,420px)]">
            <SpecialistsSection />
            <GroupsSection />
            <EventsSection />
            <section className="grid grid-cols-[0.92fr_1.08fr] items-center gap-[clamp(38px,7vw,95px)] pt-[84px] pb-[94px] scroll-mt-6 max-[720px]:grid-cols-1 max-[720px]:gap-10 max-[720px]:pt-[63px] max-[720px]:pb-[70px]" id="about">
              <div className="relative min-h-[385px] before:absolute before:inset-[20px_-18px_-18px_18px] before:border before:border-wanas-coral max-[720px]:me-[18px] max-[720px]:ms-auto max-[720px]:min-h-[300px] max-[720px]:w-[min(100%_-_18px,500px)]">
                <img className="relative block h-[385px] w-full object-cover max-[720px]:h-[300px]" src="/images/about-community.jpg" alt="مجموعة تتشارك لحظة اجتماعية دافئة" loading="lazy" />
                <div className="absolute bottom-5 left-[-12px] flex flex-col gap-[3px] bg-wanas-plum px-[17px] py-3 text-[#fffaf4]"><span className="text-[14px] font-extrabold">وَنَس</span><small className="text-[10px] text-wanas-beige">مساحة تجمعنا</small></div>
              </div>
              <div>
                <span className="text-[13px] font-bold text-wanas-coral">عن وَنَس</span>
                <h2 className="mt-3 mb-3 text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-wanas-plum max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">لأن طلب الدعم<br /><em className="text-wanas-coral not-italic">خطوة تستحق الترحيب.</em></h2>
                <p className="max-w-[590px] text-[14px] leading-[2] text-wanas-muted">وَنَس مساحة عربية تجمع الأشخاص مع مختصين معتمدين ومجتمعات مساندة. وُجدت لتقريب الدعم وجعله أكثر سهولة ودفئاً، ولتذكّرنا أن المشاركة باحترام قد تجعل الطريق أقل وحدة.</p>
                <div className="mt-[25px] grid grid-cols-2 gap-[14px] max-[480px]:grid-cols-1">
                  
                </div>
              </div>
            </section>
            <section className="relative mb-[86px] grid min-h-[385px] grid-cols-2 items-center gap-[50px] overflow-hidden bg-wanas-plum px-[clamp(28px,6vw,78px)] py-[44px] text-[#fffaf4] after:pointer-events-none after:absolute after:top-[-175px] after:left-[-145px] after:h-[320px] after:w-[320px] after:rounded-full after:border after:border-wanas-beige/24 after:shadow-[0_0_0_26px_rgb(185_168_201/7%),0_0_0_52px_rgb(185_168_201/7%)] max-[720px]:mb-[60px] max-[720px]:grid-cols-1 max-[720px]:gap-3 max-[720px]:px-[25px] max-[720px]:pt-[34px] max-[720px]:pb-10" id="assistant">
              <div className="relative grid min-h-[275px] place-items-center overflow-hidden max-[720px]:min-h-[220px]" aria-hidden="true">
                <div className="absolute h-[215px] w-[215px] rounded-full border border-wanas-beige/35 shadow-[0_0_0_17px_rgb(185_168_201/11%),0_0_0_34px_rgb(185_168_201/7%)] max-[720px]:h-[165px] max-[720px]:w-[165px]"></div><div className="absolute top-[30px] right-[8%] z-2 rounded-[3px] bg-[#fffaf4] px-[14px] py-[10px] text-[11px] font-bold text-wanas-plum shadow-[0_8px_20px_rgb(0_0_0/12%)] max-[720px]:top-[19px] max-[720px]:right-[1%]">أبحث عن مساحة دعم</div>
                <div className="absolute bottom-[37px] left-[6%] z-2 rounded-[3px] bg-wanas-beige px-[14px] py-[10px] text-[11px] font-bold text-wanas-plum shadow-[0_8px_20px_rgb(0_0_0/12%)] max-[720px]:bottom-[20px] max-[720px]:left-0">لديك خيارات مناسبة</div><div className="relative z-1 grid h-24 w-24 place-items-center rounded-full bg-wanas-coral font-[Georgia,serif] text-[51px] font-bold text-[#fffaf4] shadow-[0_0_0_12px_rgb(217_120_93/15%)] max-[720px]:h-[76px] max-[720px]:w-[76px] max-[720px]:text-[43px]">و</div>
                <span className="absolute right-[19%] bottom-[35px] text-[21px] text-wanas-beige">✳</span><span className="absolute top-[29px] left-[22%] text-[21px] text-wanas-coral">✳</span>
              </div>
              <div className="relative z-1">
                <span className="text-[13px] font-bold text-wanas-beige">مساعد وَنَس الذكي</span>
                <h2 className="mt-3 mb-3 text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-[#fffaf4] max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">ابدأ بسؤال،<br /><em className="text-[#f0ad91] not-italic">واكتشف ما يناسبك.</em></h2>
                <p className="max-w-[470px] text-[13px] leading-[1.9] text-[#e4dbe5]">يساعدك المساعد على استكشاف الأخصائيين ومجموعات الدعم والفعاليات المناسبة لما تبحث عنه.</p>
                {isAuthenticated && user?.role === 'member' ? (
                  <Link className="mt-3 inline-flex min-h-[48px] items-center justify-center gap-5 rounded-[3px] border border-wanas-coral bg-wanas-coral px-5 text-[14px] font-bold text-[#fffaf4] no-underline transition-colors duration-150 hover:border-[#fffaf4] hover:bg-transparent max-[480px]:justify-between" to="/ai-assistant">ابدأ محادثة مع المساعد<span className="text-[18px]" aria-hidden="true">←</span></Link>
                ) : !isAuthenticated ? (
                  <>
                    <p className="max-w-[470px] text-[11px] leading-[1.9] text-[#cfc2d2]">يتطلب استخدام المساعد تسجيل الدخول إلى حسابك.</p>
                    <Link className="mt-3 inline-flex min-h-[48px] items-center justify-center gap-5 rounded-[3px] border border-wanas-coral bg-wanas-coral px-5 text-[14px] font-bold text-[#fffaf4] no-underline transition-colors duration-150 hover:border-[#fffaf4] hover:bg-transparent max-[480px]:justify-between" to="/login" state={{ from: { pathname: '/ai-assistant' } }}>سجّل الدخول لاستخدام المساعد<span className="text-[18px]" aria-hidden="true">←</span></Link>
                  </>
                ) : (
                  <p className="max-w-[470px] text-[11px] leading-[1.9] text-[#cfc2d2]">المساعد الذكي متاح لحسابات الأعضاء فقط.</p>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    </PublicLayout>
  )
}

export default Home
