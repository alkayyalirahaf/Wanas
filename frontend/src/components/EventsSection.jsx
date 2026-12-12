import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/authState'
import { API_URL } from '../context/apiConfig'
import { rolePath } from './rolePath'
import { getApiError } from './apiMessages'

const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }

function formatEventDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'
  return new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function EventsSection() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { isAuthenticated, user, token } = useAuth()

  useEffect(() => {
    const requestConfig = token ? { headers: { Authorization: `Bearer ${token}` } } : {}
    axios.get(`${API_URL}/events`, requestConfig)
      .then((response) => setEvents(response.data?.data || []))
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [token])

  const restrictedActionPath = isAuthenticated ? rolePath(user.role) : '/login'

  return (
    <section className="content-section events-section" id="events">
      <div className="section-heading-row"><div className="section-heading-copy"><span className="section-kicker">لقاءات تفتح باب التواصل</span><h2>فعاليات قادمة، <em>ولحظات تجمعنا.</em></h2><p>اطّلع على الفعاليات المنشورة والمتاحة، وتعرّف على تفاصيلها.</p></div><span className="section-side-note">تعلّم · مشاركة · تواصل</span></div>
      {loading && <div className="section-state">جارٍ تحميل الفعاليات…</div>}
      {!loading && error && <div className="section-state error-state" role="alert">{error}</div>}
      {!loading && !error && events.length === 0 && <div className="section-state empty-state">لا توجد فعاليات قادمة متاحة للعرض حالياً.</div>}
      {!loading && !error && events.length > 0 && <div className="event-grid">
        {events.map((event) => (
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
    </section>
  )
}
