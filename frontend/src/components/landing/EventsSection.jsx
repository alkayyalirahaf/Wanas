import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/axios.js'

const locations = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatDate(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'سيُعلن عن الموعد'
  }

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function EventCard({ event }) {
  const coverImage = event.coverImageUrl || '/images/event-workshop.jpg'
  const location = locations[event.locationType] || 'فعالية وَنَس'
  const locationDetails = event.locationDetails || locations[event.locationType] || 'سيُعلن عن المكان'
  let hostLabel = ''
  let hostName = ''

  if (!event.group?.title && event.host?.name) {
    hostLabel = 'المضيف'
    hostName = event.host.name
  }

  function handleImageError(imageEvent) {
    if (!imageEvent.currentTarget.src.endsWith('/images/event-workshop.jpg')) {
      imageEvent.currentTarget.src = '/images/event-workshop.jpg'
    }
  }

  return (
    <Link className="group block min-w-0 overflow-hidden border border-wanas-line bg-white text-inherit no-underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-wanas-coral" to={`/events/${event.id}`}>
      <div className="relative h-[205px] overflow-hidden bg-wanas-beige after:pointer-events-none after:absolute after:inset-[35%_0_0] after:bg-linear-to-b after:from-transparent after:to-wanas-ink/35 max-[480px]:h-[190px]">
        <img className="block h-full w-full object-cover transition-transform duration-[250ms] group-hover:scale-[1.025]"
          src={coverImage}
          alt=""
          loading="lazy"
          onError={handleImageError}
        />
        <span className="absolute right-[14px] bottom-[13px] z-1 bg-wanas-cream px-[10px] py-[7px] text-[10px] font-bold text-wanas-plum">{location}</span>
      </div>
      <div className="flex min-h-[206px] flex-col px-[19px] pt-[17px] pb-[14px]">
        <span className="self-start text-[11px] font-bold text-wanas-coral">◷ {formatDate(event.startsAt)}</span>
        <h3 className="mt-[9px] mb-[5px] text-[19px] font-extrabold text-wanas-plum">{event.title}</h3>
        {event.description && <p className="mt-[2px] mb-[16px] text-[12px] leading-[1.8] text-wanas-muted line-clamp-3">{event.description}</p>}
        <div className="flex justify-between gap-[12px] border-t border-[#f0e9e0] py-[8px] text-[10px]">
          <span className="shrink-0 text-[#8a818b]">المكان</span>
          <strong className="text-left text-[10px] font-semibold text-wanas-plum">{locationDetails}</strong>
        </div>
        <div className="flex justify-between gap-[12px] border-t border-[#f0e9e0] py-[8px] text-[10px]">
          <span className="shrink-0 text-[#8a818b]">المجموعة</span>
          <strong className="text-left font-semibold text-wanas-plum">{event.group?.title || 'فعالية مستقلة'}</strong>
        </div>
        {hostName && (
          <div className="flex justify-between gap-[12px] border-t border-[#f0e9e0] py-[8px] text-[10px]">
            <span className="shrink-0 text-[#8a818b]">{hostLabel}</span>
            <strong className="text-left text-[10px] font-semibold text-wanas-plum">{hostName}</strong>
          </div>
        )}
        <span className="flex min-h-[39px] items-center justify-between gap-[12px] border-t border-wanas-line text-[12px] font-bold text-wanas-plum no-underline hover:text-wanas-coral mt-[8px]">
          عرض التفاصيل
          <span className="text-[16px]" aria-hidden="true">←</span>
        </span>
      </div>
    </Link>
  )
}

function EventsSection() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    async function fetchEvents() {
      try {
        const response = await api.get('/events')
        const list = response.data.data || []
        setEvents(list.slice(0, 3))
        setTotal(response.data.total ?? list.length)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    fetchEvents()
  }, [])

  return (
    <section className="pt-[77px] pb-[91px] scroll-mt-[25px] max-[720px]:pt-[58px] max-[720px]:pb-[62px]" id="events">
      <div className="mb-[30px] flex items-end justify-between gap-[28px] max-[720px]:mb-[22px]">
        <div className="max-w-[700px]">
          <span className="text-[13px] font-bold text-wanas-coral">لقاءات تفتح باب التواصل</span>
          <h2 className="mt-[8px] mb-[7px] text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-wanas-plum max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">فعاليات قادمة، <em className="text-wanas-coral not-italic">ولحظات تجمعنا.</em></h2>
          <p className="m-0 text-[14px] leading-[1.8] text-wanas-muted">اطّلع على الفعاليات المنشورة والمتاحة، وتعرّف على تفاصيلها.</p>
        </div>
        <span className="max-w-[185px] border-s-2 border-wanas-coral ps-[14px] text-[11px] leading-[1.8] text-[#837a84] max-[1000px]:hidden">تعلّم · مشاركة · تواصل</span>
      </div>

      {loading && <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-plum">جارٍ تحميل الفعاليات…</div>}
      {!loading && error && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#e7b9ad] bg-[#fff7f3] p-[22px] text-center text-[14px] text-[#9b4f45]" role="alert">
          تعذر تحميل البيانات حالياً.
        </div>
      )}
      {!loading && !error && events.length === 0 && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-muted">لا توجد فعاليات قادمة متاحة للعرض حالياً.</div>
      )}
      {!loading && !error && events.length > 0 && (
        <div className="grid grid-cols-3 gap-[20px] max-[1000px]:grid-cols-2 max-[480px]:grid-cols-1 max-[480px]:gap-[15px]">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
      {!loading && !error && total > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="inline-flex items-center gap-[10px] text-[13px] font-bold text-wanas-plum no-underline hover:text-wanas-coral max-[480px]:min-h-[38px]" to="/events">
            عرض الكل <span className="text-[16px]" aria-hidden="true">←</span>
          </Link>
        </div>
      )}
    </section>
  )
}

export default EventsSection
