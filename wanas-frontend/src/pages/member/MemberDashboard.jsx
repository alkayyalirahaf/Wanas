import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import DashboardLayout from '../../components/layout/DashboardLayout.jsx'
import SpecialistCard from '../../components/specialists/SpecialistCard.jsx'
import api from '../../services/axios.js'

const groupTopics = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

const locationLabels = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatEventDate(value) {
  if (!value) return 'سيُعلن عن الموعد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'

  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function GroupDiscoveryCard({ group }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <article className="flex min-w-0 flex-col border-b-[3px] border-wanas-lavender bg-white">
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-wanas-beige">
        {group.coverImageUrl && !imageFailed ? (
          <img
            className="h-full w-full object-cover"
            src={group.coverImageUrl}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="text-4xl font-bold text-wanas-plum" aria-hidden="true">و</span>
        )}
        <span className="absolute right-3 bottom-3 bg-wanas-cream px-3 py-1.5 text-xs font-semibold text-wanas-plum">
          {groupTopics[group.topic] || group.topic || 'مجتمع دعم'}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-extrabold text-wanas-plum">{group.title}</h3>
        <p className="mt-2 min-h-10 flex-1 whitespace-pre-line text-xs leading-6 text-wanas-muted">
          {group.description || 'مساحة للتواصل وتبادل الدعم.'}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-wanas-line pt-3 text-xs">
          <span className="text-wanas-muted">{group.memberships_count ?? 0} أعضاء</span>
          <Link className="font-bold text-wanas-plum hover:text-wanas-coral" to={`/groups/${group.id}`}>
            اكتشف <span aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </article>
  )
}

function EventDiscoveryCard({ event }) {
  const [imageFailed, setImageFailed] = useState(false)
  const eventLocation = locationLabels[event.locationType] || 'فعالية وَنَس'

  return (
    <article className="grid min-h-40 overflow-hidden bg-wanas-cream sm:grid-cols-[180px_1fr]">
      <div className="flex min-h-40 items-center justify-center overflow-hidden bg-wanas-beige">
        {event.coverImageUrl && !imageFailed ? (
          <img
            className="h-full min-h-40 w-full object-cover"
            src={event.coverImageUrl}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="text-4xl font-bold text-wanas-plum" aria-hidden="true">و</span>
        )}
      </div>
      <div className="flex flex-col items-start p-4 sm:p-5">
        <span className="text-xs font-bold text-wanas-coral">{formatEventDate(event.startsAt)}</span>
        <h3 className="mt-1 text-base font-extrabold text-wanas-plum">{event.title}</h3>
        <p className="mt-2 line-clamp-2 text-xs leading-6 text-wanas-muted">
          {event.description || 'مساحة للقاء وتبادل الخبرات.'}
        </p>
        <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-3 text-xs text-wanas-muted">
          <span>{event.group?.title || event.host?.name || eventLocation}</span>
          <span>{event.locationDetails || eventLocation}</span>
        </div>
        <Link className="mt-3 font-bold text-wanas-plum hover:text-wanas-coral" to={`/events/${event.id}`}>
          عرض التفاصيل <span aria-hidden="true">←</span>
        </Link>
      </div>
    </article>
  )
}

function MemberDashboard() {
  const user = useSelector((state) => state.auth.user)
  const [groups, setGroups] = useState([])
  const [events, setEvents] = useState([])
  const [specialists, setSpecialists] = useState([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [eventsLoading, setEventsLoading] = useState(true)
  const [specialistsLoading, setSpecialistsLoading] = useState(true)
  const [groupsError, setGroupsError] = useState(false)
  const [eventsError, setEventsError] = useState(false)
  const [specialistsError, setSpecialistsError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      setGroupsLoading(true)
      setGroupsError(false)

      try {
        const response = await api.get('/groups', { params: { page: 1 } })
        if (isCurrent) setGroups(Array.isArray(response.data?.data) ? response.data.data : [])
      } catch {
        if (isCurrent) setGroupsError(true)
      } finally {
        if (isCurrent) setGroupsLoading(false)
      }
    }

    async function loadEvents() {
      setEventsLoading(true)
      setEventsError(false)

      try {
        const response = await api.get('/events', { params: { page: 1 } })
        if (isCurrent) setEvents(Array.isArray(response.data?.data) ? response.data.data : [])
      } catch {
        if (isCurrent) setEventsError(true)
      } finally {
        if (isCurrent) setEventsLoading(false)
      }
    }

    async function loadSpecialists() {
      setSpecialistsLoading(true)
      setSpecialistsError(false)

      try {
        const response = await api.get('/specialists', { params: { page: 1 } })
        if (isCurrent) setSpecialists(Array.isArray(response.data?.data) ? response.data.data : [])
      } catch {
        if (isCurrent) setSpecialistsError(true)
      } finally {
        if (isCurrent) setSpecialistsLoading(false)
      }
    }

    loadGroups()
    loadEvents()
    loadSpecialists()

    return () => {
      isCurrent = false
    }
  }, [retryCount])

  function retryDashboard() {
    setRetryCount((count) => count + 1)
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl">
        <section className="relative grid items-center gap-8 bg-wanas-cream px-5 py-8 sm:px-8 sm:py-10 md:grid-cols-[1.05fr_.95fr] md:gap-12 lg:px-12">
          <div className="order-2 max-w-xl md:order-1">
            <span className="text-xs font-bold text-wanas-coral">وَنَس · مكانك بيننا</span>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold text-wanas-plum sm:text-5xl">
              مساحتك في <em className="text-wanas-coral not-italic">وَنس</em>
            </h1>
            <p className="mt-3 max-w-md text-sm leading-7 text-wanas-muted sm:text-base">
              مكانك للتواصل، اكتشاف مجموعات جديدة، والعثور على الدعم المناسب.
            </p>
            <Link className="mt-5 inline-flex min-h-11 items-center gap-5 bg-wanas-plum px-4 text-sm font-bold text-white hover:bg-wanas-plum-deep" to="/groups">
              اكتشف المجموعات <span aria-hidden="true">←</span>
            </Link>
          </div>
          <div className="relative order-1 h-52 sm:h-64 md:order-2 md:h-[270px]">
            <img className="h-full w-full rounded-[4px_4px_80px_4px] object-cover shadow-[12px_12px_0_var(--beige)]" src="/images/hero-support.jpg" alt="مساحة للحوار والدعم" />
            <span className="absolute right-[-7px] bottom-4 bg-wanas-plum px-3 py-2 text-[11px] text-white sm:right-[-10px]">
              خذ وقتك، واكتشف ما يناسبك.
            </span>
          </div>
          <p className="absolute right-5 bottom-3 text-xs text-wanas-muted sm:right-8 lg:right-12">
            أهلاً بك، <strong className="text-wanas-plum">{user?.name || 'صديق وَنَس'}</strong>
          </p>
        </section>

        <section className="border-b border-wanas-line py-10 sm:py-14" aria-labelledby="member-groups-title">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-xs font-bold text-wanas-coral">مساحة جديدة تنتظرك</span>
              <h2 id="member-groups-title" className="mt-1 text-2xl font-extrabold text-wanas-plum sm:text-3xl">
                اكتشف مجموعات <em className="text-wanas-coral not-italic">قد تشبهك</em>
              </h2>
              <p className="mt-2 text-xs leading-6 text-wanas-muted">مجتمعات للتواصل ومشاركة الخبرات في أجواء تحترم الجميع.</p>
            </div>
            <Link className="inline-flex items-center gap-2 self-start border border-wanas-beige px-3 py-2 text-xs font-bold text-wanas-plum hover:border-wanas-coral sm:self-auto" to="/groups">
              استكشف المجموعات <span aria-hidden="true">←</span>
            </Link>
          </div>

          {groupsLoading && <p className="flex min-h-24 items-center justify-center text-sm text-wanas-muted" role="status">جارٍ تحميل المجموعات…</p>}
          {!groupsLoading && groupsError && (
            <div className="rounded-xl bg-[#fff7f3] p-5 text-center text-sm text-[#974f48]" role="alert">
              تعذر تحميل المجموعات حالياً.
              <button className="ms-2 font-bold underline" type="button" onClick={retryDashboard}>إعادة المحاولة</button>
            </div>
          )}
          {!groupsLoading && !groupsError && groups.length === 0 && (
            <p className="flex min-h-24 items-center justify-center text-sm text-wanas-muted">لا توجد مجموعات متاحة حالياً.</p>
          )}
          {!groupsLoading && !groupsError && groups.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.slice(0, 3).map((group) => <GroupDiscoveryCard key={group.id} group={group} />)}
            </div>
          )}
        </section>

        <section className="border-b border-wanas-line py-10 sm:py-14" aria-labelledby="member-events-title">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-xs font-bold text-wanas-coral">لقاءات قادمة</span>
              <h2 id="member-events-title" className="mt-1 text-2xl font-extrabold text-wanas-plum sm:text-3xl">
                مساحات نلتقي <em className="text-wanas-coral not-italic">فيها</em>
              </h2>
              <p className="mt-2 text-xs leading-6 text-wanas-muted">تعرّف على اللقاءات المتاحة واختر ما يلائم اهتماماتك.</p>
            </div>
            <Link className="inline-flex items-center gap-2 self-start border border-wanas-beige px-3 py-2 text-xs font-bold text-wanas-plum hover:border-wanas-coral sm:self-auto" to="/events">
              كل الفعاليات <span aria-hidden="true">←</span>
            </Link>
          </div>

          {eventsLoading && <p className="flex min-h-24 items-center justify-center text-sm text-wanas-muted" role="status">جارٍ تحميل الفعاليات…</p>}
          {!eventsLoading && eventsError && (
            <div className="rounded-xl bg-[#fff7f3] p-5 text-center text-sm text-[#974f48]" role="alert">
              تعذر تحميل الفعاليات حالياً.
              <button className="ms-2 font-bold underline" type="button" onClick={retryDashboard}>إعادة المحاولة</button>
            </div>
          )}
          {!eventsLoading && !eventsError && events.length === 0 && (
            <p className="flex min-h-24 items-center justify-center text-sm text-wanas-muted">لا توجد فعاليات متاحة حالياً.</p>
          )}
          {!eventsLoading && !eventsError && events.length > 0 && (
            <div className="flex flex-col gap-3">
              {events.slice(0, 3).map((event) => <EventDiscoveryCard key={event.id} event={event} />)}
            </div>
          )}
        </section>

        <section className="grid gap-5 bg-[#f4eef3] p-5 sm:p-7 lg:grid-cols-[1.2fr_2fr_auto] lg:items-center" aria-labelledby="member-specialists-title">
          <div>
            <span className="text-xs font-bold text-wanas-coral">دعم مهني موثوق</span>
            <h2 id="member-specialists-title" className="mt-1 text-xl font-extrabold text-wanas-plum">
              وقد تجد ما تحتاجه في <em className="text-wanas-coral not-italic">حديث مع مختص.</em>
            </h2>
            <p className="mt-2 text-xs leading-6 text-wanas-muted">مساحة مهنية إضافية ضمن رحلتك، حين تشعر أنها مناسبة لك.</p>
          </div>

          {specialistsLoading && <p className="flex min-h-20 items-center justify-center text-sm text-wanas-muted" role="status">جارٍ تحميل الأخصائيين…</p>}
          {!specialistsLoading && specialistsError && (
            <div className="rounded-xl bg-white/70 p-4 text-center text-sm text-[#974f48]" role="alert">
              تعذر تحميل الأخصائيين حالياً.
              <button className="ms-2 font-bold underline" type="button" onClick={retryDashboard}>إعادة المحاولة</button>
            </div>
          )}
          {!specialistsLoading && !specialistsError && specialists.length === 0 && (
            <p className="flex min-h-20 items-center justify-center text-sm text-wanas-muted">لا يوجد أخصائيون متاحون للعرض حالياً.</p>
          )}
          {!specialistsLoading && !specialistsError && specialists.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {specialists.slice(0, 2).map((specialist) => <SpecialistCard key={specialist.id} specialist={specialist} />)}
            </div>
          )}

          <Link className="justify-self-start text-xs font-bold text-wanas-plum hover:text-wanas-coral" to="/specialists">
            تعرّف على الأخصائيين <span aria-hidden="true">←</span>
          </Link>
        </section>

        {user?.email && (
          <section className="my-7 flex flex-col gap-1 border-b border-wanas-line pb-4" aria-label="معلومات الحساب">
            <span className="text-xs font-bold text-wanas-coral">حسابك</span>
            <strong className="text-sm text-wanas-plum">{user.email}</strong>
          </section>
        )}
      </div>
    </DashboardLayout>
  )
}

export default MemberDashboard
