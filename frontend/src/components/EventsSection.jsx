import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { useAuth } from '../context/authState'
import { rolePath } from './rolePath'
import { getApiError } from './apiMessages'

const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }

function formatEventDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'
  return new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function EventsSection({ showAll = false, lazyLoad = false }) {
  const [events, setEvents] = useState([])
  const [shouldLoad, setShouldLoad] = useState(!lazyLoad || typeof IntersectionObserver === 'undefined')
  const [page, setPage] = useState(1)
  const [loadedPage, setLoadedPage] = useState(0)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [error, setError] = useState('')
  const { isAuthenticated, user, token } = useAuth()
  const sectionRef = useRef(null)
  const requestedPage = showAll ? page : 1
  const loading = shouldLoad && loadedPage !== requestedPage

  useEffect(() => {
    if (!lazyLoad || shouldLoad) return undefined
    let isCurrent = true
    const observer = new IntersectionObserver((entries) => {
      if (isCurrent && entries.some((entry) => entry.isIntersecting)) setShouldLoad(true)
    }, { rootMargin: '300px 0px' })

    if (sectionRef.current) observer.observe(sectionRef.current)

    return () => {
      isCurrent = false
      observer.disconnect()
    }
  }, [lazyLoad, shouldLoad])

  useEffect(() => {
    if (!shouldLoad) return undefined
    let isCurrent = true
    const controller = new AbortController()

    axiosInstance.get('/events', { params: { page: requestedPage }, signal: controller.signal })
      .then((response) => {
        if (!isCurrent) return
        setEvents(response.data?.data || [])
        setPagination({
          current_page: response.data?.current_page || requestedPage,
          last_page: response.data?.last_page || 1,
          total: response.data?.total || response.data?.data?.length || 0,
        })
        setError('')
      })
      .catch((requestError) => { if (isCurrent && !controller.signal.aborted) setError(getApiError(requestError)) })
      .finally(() => { if (isCurrent) setLoadedPage(requestedPage) })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [token, requestedPage, shouldLoad])

  const restrictedActionPath = isAuthenticated ? rolePath(user.role) : '/login'

  return (
    <section ref={sectionRef} className="content-section events-section" id="events">
      <div className="section-heading-row"><div className="section-heading-copy"><span className="section-kicker">لقاءات تفتح باب التواصل</span><h2>فعاليات قادمة، <em>ولحظات تجمعنا.</em></h2><p>اطّلع على الفعاليات المنشورة والمتاحة، وتعرّف على تفاصيلها.</p></div><span className="section-side-note">تعلّم · مشاركة · تواصل</span></div>
      {loading && <div className="section-state">جارٍ تحميل الفعاليات…</div>}
      {!loading && error && <div className="section-state error-state" role="alert">{error}</div>}
      {!loading && !error && events.length === 0 && <div className="section-state empty-state">لا توجد فعاليات قادمة متاحة للعرض حالياً.</div>}
      {!loading && !error && events.length > 0 && <div className="event-grid">
        {(showAll ? events : events.slice(0, 3)).map((event) => (
          <article className="event-card" key={event.id}>
            <div className="event-cover"><img src={event.coverImageUrl || '/images/event-workshop.jpg'} alt="" loading="lazy" onError={(imageEvent) => { imageEvent.currentTarget.src = '/images/event-workshop.jpg' }} /><span className="event-location-type">{locationLabels[event.locationType] || 'فعالية وَنَس'}</span></div>
            <div className="event-card-body"><span className="event-date">◷ {formatEventDate(event.startsAt)}</span><h3>{event.title}</h3>{event.description && <p>{event.description}</p>}
              <div className="event-detail"><span>المكان</span><strong>{event.locationDetails || locationLabels[event.locationType] || 'سيُعلن عن المكان'}</strong></div>
              {(event.group?.title || event.host?.name) && <div className="event-detail"><span>{event.group?.title ? 'المجموعة' : 'المضيف'}</span><strong>{event.group?.title || event.host?.name}</strong></div>}
              <Link className="card-action" to={restrictedActionPath}>{isAuthenticated ? 'تابع من حسابك' : 'سجّل الدخول للتسجيل'}<span aria-hidden="true">←</span></Link>
            </div>
          </article>
        ))}
      </div>}
      {!showAll && !loading && !error && pagination.total > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="button-text" to="/events">عرض الكل <span aria-hidden="true">←</span></Link>
        </div>
      )}
      {showAll && !loading && !error && pagination.last_page > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الفعاليات">
          <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>السابق</button>
          <span className="text-sm text-[#645D65]">صفحة {pagination.current_page} من {pagination.last_page}</span>
          <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= pagination.last_page} onClick={() => setPage((current) => current + 1)}>التالي</button>
        </nav>
      )}
    </section>
  )
}
