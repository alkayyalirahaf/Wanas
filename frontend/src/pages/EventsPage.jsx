import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import api from '../services/axios.js'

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

function EventCard({ event }) {
  const [imageFailed, setImageFailed] = useState(false)
  const location = locationLabels[event.locationType] || 'فعالية وَنَس'

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-wanas-line bg-white shadow-sm">
      <Link
        className="flex flex-1 flex-col rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wanas-coral"
        to={'/events/' + event.id}
        aria-label={'عرض تفاصيل الفعالية ' + event.title}
      >
        <div className="relative flex h-48 items-center justify-center overflow-hidden bg-linear-to-br from-[#f3ede5] to-wanas-beige">
          {event.coverImageUrl && !imageFailed ? (
            <img
              className="h-full w-full object-cover"
              src={event.coverImageUrl}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span className="flex size-20 items-center justify-center rounded-full border border-white/70 bg-white/70 text-4xl font-bold text-wanas-lavender" aria-hidden="true">
              و
            </span>
          )}
          <span className="absolute right-4 bottom-3 bg-wanas-cream px-3 py-1.5 text-xs font-bold text-wanas-plum">
            {location}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <p className="text-sm font-semibold text-wanas-coral">◷ {formatEventDate(event.startsAt)}</p>
          <h2 className="mt-2 text-xl font-bold text-wanas-plum">{event.title}</h2>
          {event.description && (
            <p className="mt-3 flex-1 whitespace-pre-line leading-7 text-wanas-muted">
              {event.description}
            </p>
          )}
          {!event.description && <div className="flex-1" />}

          <dl className="mt-4 space-y-2 border-t border-wanas-line pt-4 text-sm">
            <div>
              <dt className="inline font-semibold">المكان: </dt>
              <dd className="inline text-wanas-muted">{event.locationDetails || location}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">المجموعة: </dt>
              <dd className="inline text-wanas-muted">{event.group?.title || 'فعالية مستقلة'}</dd>
            </div>
            {!event.group?.title && event.host?.name && (
              <div>
                <dt className="inline font-semibold">المضيف: </dt>
                <dd className="inline text-wanas-muted">{event.host.name}</dd>
              </div>
            )}
          </dl>

          <span className="mt-4 flex min-h-10 items-center justify-between border-t border-wanas-line pt-3 text-sm font-bold text-wanas-plum">
            عرض التفاصيل
            <span aria-hidden="true">←</span>
          </span>
        </div>
      </Link>
    </article>
  )
}

function EventsPage() {
  const [events, setEvents] = useState([])
  const [eventName, setEventName] = useState('')
  const [groupId, setGroupId] = useState('')
  const [groups, setGroups] = useState([])
  const [groupsError, setGroupsError] = useState(false)
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [groupsRetry, setGroupsRetry] = useState(0)
  const [locationType, setLocationType] = useState('')
  const [location, setLocation] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true
    async function fetchGroups() {
      setGroupsLoading(true)
      setGroupsError(false)
      try {
        const response = await api.get('/event-groups')
        if (isCurrent) setGroups(Array.isArray(response.data?.data) ? response.data.data : [])
      } catch {
        if (isCurrent) setGroupsError(true)
      } finally {
        if (isCurrent) setGroupsLoading(false)
      }
    }
    fetchGroups()
    return () => { isCurrent = false }
  }, [groupsRetry])

  useEffect(() => {
    let isCurrent = true

    async function fetchEvents() {
      setLoading(true)
      setError(false)

      try {
        const response = await api.get('/events', {
          params: {
            eventName: eventName || undefined,
            groupId: groupId || undefined,
            locationType: locationType || undefined,
            location: location || undefined,
            page,
          },
        })

        if (!isCurrent) return

        setEvents(Array.isArray(response.data?.data) ? response.data.data : [])
        setLastPage(response.data?.last_page || 1)
        setTotal(response.data?.total || 0)
      } catch {
        if (isCurrent) setError(true)
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    fetchEvents()

    return () => {
      isCurrent = false
    }
  }, [eventName, groupId, locationType, location, page, retryCount])

  function updateFilter(setFilter, value) {
    setFilter(value)
    setPage(1)
  }

  return (
    <PublicLayout>
      <main className="min-h-[60vh] bg-wanas-cream text-wanas-plum">
        <section className="bg-linear-to-b from-[#f3ede5] to-wanas-cream px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-14">
          <div className="mx-auto max-w-7xl">
            <p className="mb-3 font-semibold text-wanas-coral">لقاءات تفتح باب التواصل</p>
            <h1 className="max-w-3xl text-3xl leading-tight font-bold sm:text-4xl lg:text-5xl">
              فعاليات قادمة، ولحظات تجمعنا
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-wanas-muted sm:text-lg">
              اطّلع على الفعاليات المنشورة والمتاحة، وتعرّف على تفاصيلها.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-8 grid gap-3 rounded-2xl border border-wanas-line bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">اسم الفعالية</span>
              <input className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none placeholder:text-[#9a9198] focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]" type="search" value={eventName} onChange={(event) => updateFilter(setEventName, event.target.value)} placeholder="ابحث باسم الفعالية" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">اسم المجموعة</span>
              <select className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]" value={groupId} disabled={groupsLoading || groupsError} onChange={(event) => updateFilter(setGroupId, event.target.value)}>
                <option value="">كل المجموعات</option>
                {groups.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}
              </select>
              {groupsError && <button className="mt-2 text-sm font-semibold underline" type="button" onClick={() => setGroupsRetry((count) => count + 1)}>تعذر تحميل المجموعات، أعد المحاولة</button>}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">نوع المكان</span>
              <select className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]" value={locationType} onChange={(event) => updateFilter(setLocationType, event.target.value)}>
                <option value="">كل الأماكن</option>
                {Object.entries(locationLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">تفاصيل الموقع</span>
              <input className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none placeholder:text-[#9a9198] focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]" type="search" value={location} onChange={(event) => updateFilter(setLocation, event.target.value)} placeholder="ابحث عن مدينة أو موقع" />
            </label>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold">الفعاليات المتاحة</h2>
            {!loading && !error && <p className="mt-1 text-sm text-wanas-muted">{total} فعالية متاحة</p>}
          </div>

          {loading && <p className="rounded-2xl border border-wanas-line bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل الفعاليات…</p>}
          {!loading && error && (
            <div className="rounded-2xl border border-[#e6b9b2] bg-[#fff4f1] p-6 text-center text-[#8f433c]" role="alert">
              <p>تعذر تحميل الفعاليات حالياً.</p>
              <button className="mt-3 font-semibold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
            </div>
          )}
          {!loading && !error && events.length === 0 && (
            <p className="rounded-2xl border border-wanas-line bg-white p-8 text-center text-wanas-muted">لا توجد فعاليات متاحة بهذه الخيارات حالياً.</p>
          )}
          {!loading && !error && events.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
          )}

          {!loading && !error && lastPage > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الفعاليات">
              <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>السابق</button>
              <span className="text-sm text-wanas-muted">صفحة {page} من {lastPage}</span>
              <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={page >= lastPage} onClick={() => setPage((current) => current + 1)}>التالي</button>
            </nav>
          )}
        </section>
      </main>
    </PublicLayout>
  )
}

export default EventsPage
