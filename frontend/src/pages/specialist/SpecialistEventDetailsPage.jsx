import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'

const statusLabels = {
  Draft: 'مسودة',
  Published: 'منشورة',
  Canceled: 'ملغاة',
}

const locationTypeLabels = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatEventDate(value) {
  if (!value) return 'غير محدد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function isValidImageUrl(value) {
  if (!value) return false

  const isLocalImagePath = /^\/images\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:avif|gif|jpe?g|png|webp)$/i.test(value)

  if (isLocalImagePath) {
    return true
  }

  try {
    const imageUrl = new URL(value)
    return ['http:', 'https:'].includes(imageUrl.protocol) && Boolean(imageUrl.hostname)
  } catch {
    return false
  }
}

function SpecialistEventDetailsPage() {
  const { id } = useParams()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function loadEvent() {
      setLoading(true)
      setError('')
      setNotFound(false)
      setEvent(null)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/specialist/events/${id}`)

        if (isCurrent) {
          setEvent(response.data?.data || null)
          if (!response.data?.data) setNotFound(true)
        }
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else if (requestError.response?.status === 401) {
          setError('انتهت جلسة تسجيل الدخول أو تعذر التحقق منها. سجّل الدخول مجدداً ثم حاول.')
        } else if (requestError.response?.status === 403) {
          setError('لا تملك صلاحية الوصول إلى تفاصيل هذه الفعالية.')
        } else {
          setError('تعذر تحميل تفاصيل الفعالية حالياً. تحقق من اتصالك وحاول مرة أخرى.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvent()

    return () => {
      isCurrent = false
    }
  }, [id, retryCount])

  return (
    <SpecialistLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/specialist/events">
          ← العودة إلى فعالياتي
        </Link>

        {loading && (
          <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">
            جارٍ تحميل تفاصيل الفعالية…
          </p>
        )}

        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button
              className="mt-3 font-bold underline"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {!loading && notFound && (
          <div className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-6">
            <h1 className="text-2xl font-bold text-wanas-plum">لم نعثر على هذه الفعالية</h1>
            <p className="mt-2 leading-7 text-wanas-muted">
              قد تكون الفعالية غير موجودة أو لا يمكنك الوصول إليها.
            </p>
          </div>
        )}

        {!loading && !error && !notFound && event && (
          <article className="mt-6 overflow-hidden rounded-2xl border border-wanas-line bg-wanas-cream">
            {isValidImageUrl(event.coverImageUrl) && (
              <img
                className="h-48 w-full object-cover sm:h-64"
                src={event.coverImageUrl}
                alt={`صورة فعالية ${event.title}`}
              />
            )}

            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-semibold text-wanas-coral">تفاصيل الفعالية المستقلة</p>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-wanas-plum">
                  {statusLabels[event.status] || event.status || 'حالة غير محددة'}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-wanas-plum sm:text-3xl">{event.title}</h1>
              {event.description && (
                <p className="mt-4 whitespace-pre-line leading-8 text-wanas-muted">{event.description}</p>
              )}

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">نوع المكان</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">
                    {locationTypeLabels[event.locationType] || event.locationType || 'غير محدد'}
                  </dd>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">تفاصيل المكان</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">{event.locationDetails || 'غير محدد'}</dd>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">تبدأ</dt>
                  <dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.startsAt)}</dd>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">تنتهي</dt>
                  <dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.endsAt)}</dd>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">السعة</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">{event.capacity ?? 'غير محددة'}</dd>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">عدد الحضور</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">{event.attendees_count ?? 0}</dd>
                </div>
              </dl>

              <section className="mt-8" aria-labelledby="event-attendees-heading">
                <h2 id="event-attendees-heading" className="text-xl font-bold text-wanas-plum">الحضور</h2>
                {Array.isArray(event.attendees) && event.attendees.length > 0 ? (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {event.attendees.map((attendee) => (
                      <li className="rounded-xl border border-wanas-line bg-white p-4" key={attendee.id || attendee.user?.id}>
                        <p className="font-bold text-wanas-plum">{attendee.user?.name || 'اسم غير متاح'}</p>
                        <p className="mt-1 break-all text-sm text-wanas-muted">
                          {attendee.user?.email || 'بريد إلكتروني غير متاح'}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl border border-wanas-line bg-white p-4 text-wanas-muted">
                    لا يوجد حضور مسجل لهذه الفعالية حتى الآن.
                  </p>
                )}
              </section>

              <div className="mt-6 flex flex-wrap gap-3 border-t border-wanas-line pt-5">
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep"
                  to={`/specialist/events/${id}/edit`}
                >
                  تعديل الفعالية
                </Link>
                {event.status !== 'Canceled' && (
                  <button
                    className="min-h-11 rounded-xl border border-[#E6B9B2] bg-white px-5 py-3 font-bold text-[#8F433C] disabled:cursor-not-allowed disabled:opacity-60"
                    type="button"
                    disabled
                    title="إلغاء الفعالية سيكون متاحاً في مرحلة لاحقة."
                  >
                    إلغاء الفعالية
                  </button>
                )}
              </div>
              {event.status !== 'Canceled' && (
                <p className="mt-2 text-sm text-wanas-muted">إلغاء الفعاليات غير متاح بعد.</p>
              )}
            </div>
          </article>
        )}
      </section>
    </SpecialistLayout>
  )
}

export default SpecialistEventDetailsPage
