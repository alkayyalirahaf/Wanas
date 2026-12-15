import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { useAuth } from '../context/authState'
import { getApiError } from '../components/apiMessages'
import '../styles/pages/MemberHomePage.css'

const GROUP_FALLBACK = '/images/group-community.jpg'
const EVENT_FALLBACK = '/images/event-workshop.jpg'
const SPECIALIST_FALLBACK = '/images/hero-support.jpg'
const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'
  return new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function PageState({ loading, error, empty, children }) {
  if (loading) return <div className="member-state">جارٍ التحميل…</div>
  if (error) return <div className="member-state member-error" role="alert">{error}</div>
  if (empty) return <div className="member-state">{empty}</div>
  return children
}

export default function MemberHomePage() {
  const { user, token } = useAuth()
  const [myGroups, setMyGroups] = useState({ items: [], loading: true, error: '' })
  const [myEvents, setMyEvents] = useState({ items: [], loading: true, error: '' })
  const [groups, setGroups] = useState({ items: [], loading: true, error: '' })
  const [events, setEvents] = useState({ items: [], loading: true, error: '' })
  const [specialists, setSpecialists] = useState({ items: [], loading: true, error: '' })
  const [facilitatorApplication, setFacilitatorApplication] = useState({ item: null, loading: true, error: '' })

  useEffect(() => {
    axiosInstance.get('/my-groups')
      .then((response) => setMyGroups({ items: response.data?.data || [], loading: false, error: '' }))
      .catch((error) => setMyGroups({ items: [], loading: false, error: getApiError(error) }))
    axiosInstance.get('/my-events')
      .then((response) => setMyEvents({ items: response.data?.data || [], loading: false, error: '' }))
      .catch((error) => setMyEvents({ items: [], loading: false, error: getApiError(error) }))
    axiosInstance.get('/groups', { skipAuth: true })
      .then((response) => setGroups({ items: response.data?.data || [], loading: false, error: '' }))
      .catch((error) => setGroups({ items: [], loading: false, error: getApiError(error) }))
    axiosInstance.get('/events')
      .then((response) => setEvents({ items: response.data?.data || [], loading: false, error: '' }))
      .catch((error) => setEvents({ items: [], loading: false, error: getApiError(error) }))
    axiosInstance.get('/specialists', { skipAuth: true })
      .then((response) => setSpecialists({ items: response.data?.data || [], loading: false, error: '' }))
      .catch((error) => setSpecialists({ items: [], loading: false, error: getApiError(error) }))
    if (user.role === 'member') {
      axiosInstance.get('/my-facilitator-application')
        .then((response) => setFacilitatorApplication({ item: response.data?.data || null, loading: false, error: '' }))
        .catch((error) => {
          if (error.response?.status === 404) setFacilitatorApplication({ item: null, loading: false, error: '' })
          else setFacilitatorApplication({ item: null, loading: false, error: getApiError(error) })
        })
    }
  }, [token, user.role])

  const activeMemberships = myGroups.items.filter((membership) => membership.status === 'Active' && membership.group)
  const registeredEvents = myEvents.items.map((item) => item.event).filter(Boolean)
  const joinedGroupIds = new Set(activeMemberships.map((membership) => membership.group.id))
  const registeredEventIds = new Set(registeredEvents.map((event) => event.id))
  const suggestedGroups = groups.items.filter((group) => !joinedGroupIds.has(group.id))
  const suggestedEvents = events.items.filter((event) => !registeredEventIds.has(event.id))

  return (
    <div className="member-home" dir="rtl" lang="ar">
      <Navbar />
      <main>
        <section className="member-hero" id="home">
          <div className="member-hero-copy">
            <span className="member-kicker">وَنَس · مكانك بيننا</span>
            <h1>مساحتك في <em>وَنس</em></h1>
            <p>مكانك للتواصل، اكتشاف مجموعات جديدة، والعثور على الدعم المناسب.</p>
            <Link className="member-primary-button" to="/groups">اكتشف المجموعات <span aria-hidden="true">←</span></Link>
          </div>
          <div className="member-hero-image"><img src="/images/hero-support.jpg" alt="مساحة للحوار والدعم" /><span>خذ وقتك، واكتشف ما يناسبك.</span></div>
          <div className="member-hello">أهلاً بك، <strong>{user.name}</strong></div>
        </section>

        {user.role === 'member' && (
          <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8" aria-labelledby="facilitator-application-heading">
            <div className="flex flex-col gap-6 rounded-3xl bg-[#49324F] p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-8 lg:p-10">
              <div className="max-w-2xl">
                <p className="mb-2 text-sm font-bold text-[#F0C6AF]">مساحة للمساندة والعطاء</p>
                <h2 id="facilitator-application-heading" className="text-2xl font-bold leading-tight sm:text-3xl">كن جزءًا من التغيير في وَنس</h2>
                <p className="mt-3 leading-8 text-white/85">هل ترغب في مساعدة أشخاص يمرّون بتجارب مشابهة من خلال تيسير مجموعات الدعم؟</p>
                {facilitatorApplication.loading && <p className="mt-3 text-sm text-white/75" role="status">جارٍ التحقق من حالة طلبك…</p>}
                {!facilitatorApplication.loading && facilitatorApplication.item?.status === 'Pending' && (
                  <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-[#F8E6D9]" role="status">طلبك قيد المراجعة. سنحدّثك عند صدور القرار، ولا حاجة لإرسال طلب آخر الآن.</p>
                )}
                {!facilitatorApplication.loading && facilitatorApplication.item?.status === 'Rejected' && (
                  <div className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-[#F8E6D9]">
                    <p>تم رفض طلبك السابق. يمكنك مراجعة السبب وإعادة التقديم.</p>
                    {facilitatorApplication.item.reason && <p className="mt-1"><strong>سبب الرفض: </strong>{facilitatorApplication.item.reason}</p>}
                  </div>
                )}
                {!facilitatorApplication.loading && facilitatorApplication.item?.status === 'Approved' && (
                  <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-[#D9EAD9]" role="status">تمت الموافقة على طلبك، وأصبح دور حسابك ميسّراً في وَنس.</p>
                )}
                {!facilitatorApplication.loading && facilitatorApplication.error && (
                  <p className="mt-3 rounded-xl bg-white/10 px-4 py-3 leading-7 text-[#F8E6D9]" role="alert">تعذّر التحقق من حالة الطلب حالياً. يمكنك فتح صفحة الطلب للاطلاع عليها.</p>
                )}
              </div>
              <Link
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F0C6AF] px-5 py-3 font-bold text-[#49324F] transition hover:bg-[#F7D8C7] focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#49324F]"
                to="/account/member/facilitator-application"
              >
                {facilitatorApplication.item?.status === 'Pending' ? 'متابعة حالة الطلب' : facilitatorApplication.item?.status === 'Approved' ? 'عرض حالة الموافقة' : 'قدّم طلبًا لتصبح ميسّرًا'}
                <span aria-hidden="true">←</span>
              </Link>
            </div>
          </section>
        )}

        <div className="member-content">

          <section className="member-personal-grid" aria-label="مساحتي">
            <article className="member-panel my-groups-panel" id="my-groups">
              <div className="member-section-heading"><div><span className="member-kicker">مساحاتك</span><h2>مجموعاتي</h2></div><Link to="/groups">عرض الكل <span aria-hidden="true">←</span></Link></div>
              <PageState loading={myGroups.loading} error={myGroups.error} empty={!myGroups.loading && !myGroups.error && activeMemberships.length === 0 ? 'لم تنضم إلى مجموعة بعد. يمكنك استكشاف المساحات العامة واختيار ما يناسبك.' : ''}>
                <div className="my-group-list">{activeMemberships.slice(0, 3).map((membership) => <div className="my-group-row" key={membership.id}><img src={membership.group.coverImageUrl || GROUP_FALLBACK} alt="" onError={(event) => { event.currentTarget.src = GROUP_FALLBACK }} /><div><h3>{membership.group.title}</h3><p>{membership.group.description || 'مساحة للتواصل وتبادل الدعم.'}</p></div><span aria-hidden="true">↗</span></div>)}</div>
              </PageState>
            </article>

            <article className="member-panel my-events-panel" id="my-events">
              <div className="member-section-heading"><div><span className="member-kicker">على تقويمك</span><h2>فعالياتي القادمة</h2></div><Link to="#events">عرض الكل <span aria-hidden="true">←</span></Link></div>
              <PageState loading={myEvents.loading} error={myEvents.error} empty={!myEvents.loading && !myEvents.error && registeredEvents.length === 0 ? 'لا توجد فعاليات مسجّل بها حالياً. استكشف اللقاءات القادمة.' : ''}>
                <div className="my-event-list">{registeredEvents.slice(0, 3).map((event) => <article className="my-event-row" key={event.id}><div className="my-event-date"><span>{formatDate(event.startsAt)}</span></div><div><h3>{event.title}</h3><p>{event.group?.title || event.host?.name || locationLabels[event.locationType] || 'لقاء مجتمعي'}</p></div></article>)}</div>
              </PageState>
            </article>
          </section>

          <section className="member-discovery-section" id="groups">
            <div className="member-section-heading discovery-heading"><div><span className="member-kicker">مساحة جديدة تنتظرك</span><h2>اكتشف مجموعات <em>قد تشبهك</em></h2><p>مجتمعات عامة للتواصل ومشاركة الخبرات في أجواء تحترم الجميع.</p></div><Link className="member-outline-link" to="/groups">استكشف المجموعات <span aria-hidden="true">←</span></Link></div>
            <PageState loading={groups.loading} error={groups.error} empty={!groups.loading && !groups.error && suggestedGroups.length === 0 ? 'لا توجد مجموعات عامة جديدة للعرض حالياً.' : ''}>
              <div className="member-group-grid">{suggestedGroups.slice(0, 3).map((group) => <article className="member-discovery-group" key={group.id}><div className="member-group-image"><img src={group.coverImageUrl || GROUP_FALLBACK} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = GROUP_FALLBACK }} /><span>{group.topic || 'مجتمع دعم'}</span></div><div className="member-discovery-body"><h3>{group.title}</h3><p>{group.description || 'مساحة للتواصل وتبادل الدعم.'}</p><div className="member-card-foot"><small>{group.memberships_count ?? 0} عضواً</small><Link to="/groups" aria-label={`اكتشف مجموعة ${group.title}`}>اكتشف <span aria-hidden="true">←</span></Link></div></div></article>)}</div>
            </PageState>
          </section>

          <section className="member-events-section" id="events">
            <div className="member-section-heading discovery-heading"><div><span className="member-kicker">لقاءات قادمة</span><h2>مساحات نلتقي <em>فيها</em></h2><p>تعرّف على اللقاءات المتاحة، واختر ما يلائم وقتك واهتماماتك.</p></div><Link className="member-outline-link" to="#events">كل الفعاليات <span aria-hidden="true">←</span></Link></div>
            <PageState loading={events.loading} error={events.error} empty={!events.loading && !events.error && suggestedEvents.length === 0 ? 'لا توجد فعاليات جديدة متاحة حالياً.' : ''}>
              <div className="member-event-list">{suggestedEvents.slice(0, 3).map((event) => <article className="member-editorial-event" key={event.id}><img src={event.coverImageUrl || EVENT_FALLBACK} alt="" loading="lazy" onError={(imageEvent) => { imageEvent.currentTarget.src = EVENT_FALLBACK }} /><div className="member-event-copy"><span className="member-event-date">{formatDate(event.startsAt)}</span><h3>{event.title}</h3><p>{event.description || 'مساحة للقاء وتبادل الخبرات.'}</p><div className="member-event-meta"><span>{event.group?.title || event.host?.name || 'فعالية وَنَس'}</span><span>{event.locationDetails || locationLabels[event.locationType] || 'سيُعلن عن المكان'}</span></div></div></article>)}</div>
            </PageState>
          </section>

          <section className="member-specialist-strip" id="specialists">
            <div><span className="member-kicker">دعم مهني موثوق</span><h2>وقد تجد ما تحتاجه في <em>حديث مع مختص.</em></h2><p>مساحة مهنية إضافية ضمن رحلتك، حين تشعر أنها مناسبة لك.</p></div>
            <PageState loading={specialists.loading} error={specialists.error} empty={!specialists.loading && !specialists.error && specialists.items.length === 0 ? 'لا يوجد مختصون متاحون للعرض حالياً.' : ''}>
              {specialists.items.slice(0, 2).map((specialist) => <div className="member-specialist-mini" key={specialist.id}><img src={specialist.user?.profileImageUrl || SPECIALIST_FALLBACK} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = SPECIALIST_FALLBACK }} /><div><strong>{specialist.user?.name || 'مختص'}</strong><span>{specialist.specialty || 'دعم مهني'}{specialist.city ? ` · ${specialist.city}` : ''}</span></div></div>)}
            </PageState>
            <Link className="member-specialist-link" to="#specialists">تعرّف على الأخصائيين <span aria-hidden="true">←</span></Link>
          </section>

          <section className="member-assistant-strip" id="assistant"><div className="assistant-mark" aria-hidden="true">و</div><div><span className="member-kicker">مساعد وَنَس الذكي</span><h2>ابدأ بسؤال، واكتشف ما يناسبك.</h2><p>تعرّف على فكرة المساعد الذكي واكتشف كيف يساعدك في استكشاف خيارات الدعم المتاحة.</p></div><Link to="#assistant" className="member-assistant-link">تعرّف على المساعد <span aria-hidden="true">←</span></Link></section>

          <section className="member-account-bar" id="account"><div><span className="member-kicker">حسابك</span><strong>{user.email}</strong></div></section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
