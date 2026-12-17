import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const pendingMyEventsRequests = new Map()
const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }

function getSharedMyEventsRequest(key, request) {
  if (!pendingMyEventsRequests.has(key)) {
    const requestPromise = Promise.resolve()
      .then(request)
      .finally(() => {
        if (pendingMyEventsRequests.get(key) === requestPromise) pendingMyEventsRequests.delete(key)
      })
    pendingMyEventsRequests.set(key, requestPromise)
  }

  return pendingMyEventsRequests.get(key)
}

function formatDate(value) {
  if (!value) return 'سيُعلن عن الموعد'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'سيُعلن عن الموعد' : new Intl.DateTimeFormat('ar-JO', { dateStyle: 'full', timeStyle: 'short' }).format(date)
}

export default function MyEventsPage() {
  const { token } = useAuth()
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState({ key: '', items: [], currentPage: 1, lastPage: 1, total: 0, error: '' })
  const requestKey = `${token || 'no-token'}:${page}:${retryCount}`
  const loading = result.key !== requestKey
  const registrations = loading ? [] : result.items
  const error = loading ? '' : result.error

  useEffect(() => {
    let isCurrent = true

    getSharedMyEventsRequest(requestKey, () => axiosInstance.get('/my-events', { params: { page } }))
      .then((response) => {
        if (!isCurrent) return
        const pagination = response.data || {}
        setResult({
          key: requestKey,
          items: Array.isArray(pagination.data) ? pagination.data : [],
          currentPage: pagination.current_page || page,
          lastPage: pagination.last_page || 1,
          total: pagination.total || 0,
          error: '',
        })
      })
      .catch((requestError) => {
        if (!isCurrent) return
        setResult({ key: requestKey, items: [], currentPage: page, lastPage: 1, total: 0, error: getApiError(requestError) })
      })

    return () => { isCurrent = false }
  }, [page, requestKey])

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/account/profile">← العودة إلى حسابي</Link>
        <header className="mt-6">
          <p className="font-semibold text-[#A35F56]">لقاءاتك ومساحات التواصل</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">فعالياتي</h1>
          <p className="mt-3 leading-8 text-[#645D65]">الفعاليات التي سجلت فيها، مع تفاصيل موعدها ومكانها.</p>
        </header>

        {loading && <p className="mt-8 rounded-2xl bg-white p-8 text-center text-[#645D65]" role="status">جارٍ تحميل فعالياتك…</p>}
        {!loading && error && (
          <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-4 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </section>
        )}
        {!loading && !error && registrations.length === 0 && <p className="mt-8 rounded-2xl bg-white p-8 text-center leading-7 text-[#645D65]">لم تسجل في أي فعالية متاحة حالياً.</p>}

        {!loading && !error && registrations.length > 0 && (
          <>
            <p className="mt-6 text-sm text-[#766D75]">لديك {result.total} فعالية مسجل فيها</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {registrations.map((registration) => {
                const event = registration.event
                if (!event) return null
                const organizer = event.group?.title || event.host?.name
                return (
                  <article key={registration.id} className="overflow-hidden rounded-2xl border border-[#E9DCCB] bg-white shadow-sm">
                    <Link to={`/events/${event.id}`} className="block text-inherit no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#805F7D]">
                      {event.coverImageUrl && <img className="h-44 w-full bg-[#F8F5F1] object-cover" src={event.coverImageUrl} alt="" loading="lazy" onError={(imageEvent) => { imageEvent.currentTarget.style.display = 'none' }} />}
                      <div className="p-5">
                        <span className="rounded-full bg-[#EEF3ED] px-3 py-1 text-sm font-bold text-[#49654F]">مسجل</span>
                        <h2 className="mt-3 text-xl font-bold">{event.title}</h2>
                        {event.description && <p className="mt-2 line-clamp-3 leading-7 text-[#645D65]">{event.description}</p>}
                        <dl className="mt-4 space-y-2 text-sm text-[#645D65]">
                          <div><dt className="inline font-semibold text-[#49324F]">التاريخ والوقت: </dt><dd className="inline">{formatDate(event.startsAt)}</dd></div>
                          <div><dt className="inline font-semibold text-[#49324F]">المكان: </dt><dd className="inline">{event.locationDetails || locationLabels[event.locationType] || 'سيُعلن عن المكان'}</dd></div>
                          {event.locationType && <div><dt className="inline font-semibold text-[#49324F]">نوع الفعالية: </dt><dd className="inline">{locationLabels[event.locationType] || event.locationType}</dd></div>}
                          {organizer && <div><dt className="inline font-semibold text-[#49324F]">الجهة المنظمة: </dt><dd className="inline">{organizer}</dd></div>}
                          {registration.joinedAt && <div><dt className="inline font-semibold text-[#49324F]">تاريخ التسجيل: </dt><dd className="inline">{formatDate(registration.joinedAt)}</dd></div>}
                        </dl>
                        <span className="mt-5 flex items-center justify-between border-t border-[#F0E9E0] pt-3 font-bold text-[#805F7D]">عرض التفاصيل <span aria-hidden="true">←</span></span>
                      </div>
                    </Link>
                  </article>
                )
              })}
            </div>

            {result.lastPage > 1 && (
              <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الفعاليات المسجل فيها">
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>السابق</button>
                <span className="text-sm text-[#645D65]">صفحة {result.currentPage} من {result.lastPage}</span>
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= result.lastPage || loading} onClick={() => setPage((current) => current + 1)}>التالي</button>
              </nav>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
