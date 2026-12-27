import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

const statusLabels = {
  Draft: 'مسودة',
  Published: 'منشورة',
  Canceled: 'ملغاة',
}

const locationLabels = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatEventDate(dateValue) {
  if (!dateValue) return 'غير محدد'

  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function FacilitatorEventDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [notice, setNotice] = useState(location.state?.message || '')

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
        const response = await api.get(`/facilitator/events/${id}`)
        if (isCurrent) setEvent(response.data?.event || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(requestError.response?.data?.message || 'تعذر تحميل تفاصيل الفعالية حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvent()

    return () => {
      isCurrent = false
    }
  }, [id, retryCount, refreshCount])

  async function cancelEvent() {
    if (!event || event.status === 'Canceled') return

    const confirmed = window.confirm(`هل أنت متأكد من إلغاء فعالية "${event.title}"؟`)
    if (!confirmed) return

    setCancelLoading(true)
    setCancelError('')
    setNotice('')

    try {
      await api.patch(`/facilitator/events/${id}/cancel`)
      setNotice('تم إلغاء الفعالية.')
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      if (requestError.response?.status === 409) {
        setNotice('الفعالية ملغاة بالفعل.')
        setRefreshCount((count) => count + 1)
      } else if (requestError.response?.status === 404) {
        setCancelError('لم تعد هذه الفعالية متاحة لحسابك.')
      } else {
        setCancelError(requestError.response?.data?.message || 'تعذر إلغاء الفعالية حالياً.')
      }
    } finally {
      setCancelLoading(false)
    }
  }

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/facilitator/events">← العودة إلى فعالياتي</Link>
        {notice && <p className="mt-5 rounded-xl bg-[#EEF3ED] p-4 text-[#49654F]" role="status">{notice}</p>}

        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل تفاصيل الفعالية…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && notFound && (
          <div className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-6">
            <h1 className="text-2xl font-bold text-wanas-plum">لم نعثر على هذه الفعالية</h1>
            <p className="mt-2 leading-7 text-wanas-muted">قد تكون الفعالية غير موجودة أو لا تتبع إحدى مجموعاتك.</p>
          </div>
        )}
        {!loading && !error && !notFound && event && (
          <article className="mt-6 overflow-hidden rounded-2xl border border-wanas-line bg-wanas-cream">
            {event.coverImageUrl && <img className="h-48 w-full object-cover sm:h-64" src={event.coverImageUrl} alt="" />}
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold text-wanas-coral">{event.group?.title || 'قروب غير متاح'}</p>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-wanas-plum">{statusLabels[event.status] || event.status}</span>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold text-wanas-plum">{event.title}</h1>
              {event.description && <p className="mt-4 whitespace-pre-line leading-8 text-wanas-muted">{event.description}</p>}

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">نوع المكان</dt><dd className="mt-1 font-bold text-wanas-plum">{locationLabels[event.locationType] || event.locationType || 'غير محدد'}</dd></div>
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">تفاصيل المكان</dt><dd className="mt-1 font-bold text-wanas-plum">{event.locationDetails || 'غير محدد'}</dd></div>
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">السعة</dt><dd className="mt-1 font-bold text-wanas-plum">{event.capacity ?? 'غير محدد'}</dd></div>
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">عدد الحضور</dt><dd className="mt-1 font-bold text-wanas-plum">{event.attendees_count ?? 0}</dd></div>
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">تبدأ</dt><dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.startsAt)}</dd></div>
                <div className="rounded-xl border border-wanas-line bg-white p-4"><dt className="text-sm text-wanas-muted">تنتهي</dt><dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.endsAt)}</dd></div>
              </dl>

              {cancelError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{cancelError}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <button className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep" type="button" onClick={() => navigate(`/facilitator/events/${id}/edit`)}>تعديل الفعالية</button>
                {event.status !== 'Canceled' && (
                  <button className="rounded-xl border border-[#E6B9B2] bg-white px-5 py-3 font-bold text-[#8F433C] hover:bg-[#FFF4F1] disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={cancelEvent} disabled={cancelLoading}>
                    {cancelLoading ? 'جارٍ الإلغاء…' : 'إلغاء الفعالية'}
                  </button>
                )}
              </div>
              {event.status === 'Canceled' && <p className="mt-4 text-sm text-wanas-muted">هذه الفعالية ملغاة بالفعل.</p>}
            </div>
          </article>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorEventDetailsPage
