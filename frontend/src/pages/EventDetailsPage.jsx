import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }
const pendingEventRequests = new Map()

function getSharedEventRequest(key, request) {
  if (!pendingEventRequests.has(key)) {
    const requestPromise = Promise.resolve()
      .then(request)
      .finally(() => {
        if (pendingEventRequests.get(key) === requestPromise) pendingEventRequests.delete(key)
      })
    pendingEventRequests.set(key, requestPromise)
  }

  return pendingEventRequests.get(key)
}

function formatDate(value) {
  if (!value) return 'سيُعلن عن الموعد'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'
  return new Intl.DateTimeFormat('ar-JO', { dateStyle: 'full', timeStyle: 'short' }).format(date)
}

export default function EventDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const [event, setEvent] = useState(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [registrationLoading, setRegistrationLoading] = useState(false)
  const [unregistrationLoading, setUnregistrationLoading] = useState(false)
  const [confirmUnregistration, setConfirmUnregistration] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [registrationMessage, setRegistrationMessage] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const pageIsMounted = useRef(false)
  const unregistrationLock = useRef(false)
  const requestKey = `${id}:${isAuthenticated ? user?.id || 'authenticated' : 'guest'}:${retryCount}`
  const loading = loadedKey !== requestKey
  const currentEvent = loading ? null : event
  const currentError = loading ? '' : error
  const isRegistered = currentEvent?.isRegistered === true
  const registrationKnown = typeof currentEvent?.isRegistered === 'boolean'

  useEffect(() => {
    pageIsMounted.current = true
    return () => { pageIsMounted.current = false }
  }, [])

  useEffect(() => {
    let isCurrent = true

    getSharedEventRequest(`event:${requestKey}`, () => axiosInstance.get(`/events/${id}`))
      .then((response) => {
        if (!isCurrent) return
        if (!response.data?.id) {
          setEvent(null)
          setError('لم تُرجع الخدمة تفاصيل لهذه الفعالية.')
          setNotFound(true)
          return
        }
        setEvent(response.data)
        setError('')
        setNotFound(false)
        setRegistrationError('')
        setRegistrationMessage('')
      })
      .catch((requestError) => {
        if (!isCurrent) return
        setEvent(null)
        setError(getApiError(requestError))
        setNotFound(requestError.response?.status === 404)
      })
      .finally(() => {
        if (isCurrent) setLoadedKey(requestKey)
      })

    return () => { isCurrent = false }
  }, [id, requestKey])

  async function registerForEvent() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: location.pathname, search: location.search } } })
      return
    }
    if (registrationLoading || isRegistered || !registrationKnown) return

    setRegistrationLoading(true)
    setRegistrationError('')
    setRegistrationMessage('')

    try {
      await axiosInstance.post(`/events/${id}/register`)
      if (!pageIsMounted.current) return
      setEvent((current) => current ? {
        ...current,
        isRegistered: true,
        attendees_count: Number(current.attendees_count || 0) + 1,
      } : current)
      setRegistrationMessage('تم تسجيلك في الفعالية بنجاح. يسعدنا انضمامك!')
    } catch (requestError) {
      if (!pageIsMounted.current) return
      const status = requestError.response?.status
      const message = requestError.response?.data?.message?.toLowerCase() || ''

      if (status === 409 && message.includes('already registered')) {
        setEvent((current) => current ? { ...current, isRegistered: true } : current)
        setRegistrationMessage('أنت مسجل بالفعل في هذه الفعالية.')
      } else if (status === 409 && message.includes('fully booked')) {
        setRegistrationError('اكتملت مقاعد هذه الفعالية حالياً.')
      } else if (status === 403) {
        setRegistrationError('يتطلب التسجيل في هذه الفعالية عضوية نشطة في مجموعتها الخاصة.')
      } else {
        setRegistrationError(getApiError(requestError))
      }
    } finally {
      if (pageIsMounted.current) setRegistrationLoading(false)
    }
  }

  async function unregisterFromEvent() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: location.pathname, search: location.search } } })
      return
    }
    if (!isRegistered || unregistrationLock.current) return

    unregistrationLock.current = true
    setUnregistrationLoading(true)
    setRegistrationError('')
    setRegistrationMessage('')
    try {
      await axiosInstance.delete(`/events/${id}/unregister`)
      if (!pageIsMounted.current) return
      setEvent((current) => {
        if (!current) return current
        const nextEvent = { ...current, isRegistered: false }
        if (current.attendees_count !== null && current.attendees_count !== undefined) {
          nextEvent.attendees_count = Math.max(0, Number(current.attendees_count || 0) - 1)
        }
        return nextEvent
      })
      setConfirmUnregistration(false)
      setRegistrationMessage('تم إلغاء انضمامك إلى الفعالية بنجاح.')
    } catch (requestError) {
      if (!pageIsMounted.current) return
      setRegistrationError(requestError.response?.status === 404
        ? 'تعذر العثور على تسجيلك في هذه الفعالية. ربما أُلغي مسبقاً أو لم تعد الفعالية متاحة.'
        : getApiError(requestError))
    } finally {
      unregistrationLock.current = false
      if (pageIsMounted.current) setUnregistrationLoading(false)
    }
  }

  const organizerName = currentEvent?.group?.title || currentEvent?.host?.name
  const dateText = currentEvent?.startsAt
    ? `${formatDate(currentEvent.startsAt)}${currentEvent.endsAt ? ` — ${new Intl.DateTimeFormat('ar-JO', { timeStyle: 'short' }).format(new Date(currentEvent.endsAt))}` : ''}`
    : 'سيُعلن عن الموعد'

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/events">← العودة إلى الفعاليات</Link>

        {loading && <p className="mt-8 rounded-2xl bg-white p-8 text-center text-[#645D65]" role="status">جارٍ تحميل تفاصيل الفعالية…</p>}

        {!loading && currentError && (
          <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 sm:p-8" role="alert">
            <h1 className="text-2xl font-bold">{notFound ? 'الفعالية غير متاحة' : 'تعذر تحميل الفعالية'}</h1>
            <p className="mt-3 leading-7 text-[#645D65]">{notFound ? 'قد تكون الفعالية خاصة أو انتهت أو لم تعد منشورة.' : currentError}</p>
            {!notFound && <button className="mt-5 rounded-xl bg-[#49324F] px-5 py-3 font-bold text-white hover:bg-[#38263E]" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>}
          </section>
        )}

        {!loading && !currentError && currentEvent && (
          <>
            <article className="mt-7 overflow-hidden rounded-3xl border border-[#E9DCCB] bg-white shadow-sm">
              {currentEvent.coverImageUrl && (
                <img
                  className="max-h-[420px] w-full bg-[#F8F5F1] object-cover"
                  src={currentEvent.coverImageUrl}
                  alt=""
                  loading="lazy"
                  onError={(imageEvent) => { imageEvent.currentTarget.style.display = 'none' }}
                />
              )}
              <div className="p-5 sm:p-8 lg:p-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F4EEF3] px-3 py-1 text-sm font-bold text-[#805F7D]">{locationLabels[currentEvent.locationType] || 'فعالية وَنَس'}</span>
                  {currentEvent.group?.isPrivate && <span className="rounded-full bg-[#FFF5E8] px-3 py-1 text-sm font-bold text-[#8C5A22]">فعالية مجموعة خاصة</span>}
                </div>
                <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">{currentEvent.title}</h1>
                {currentEvent.description && <p className="mt-5 whitespace-pre-line leading-8 text-[#645D65]">{currentEvent.description}</p>}

                <dl className="mt-7 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F8F5F1] p-4 sm:col-span-2">
                    <dt className="text-sm text-[#766D75]">التاريخ والوقت</dt>
                    <dd className="mt-1 font-bold">{dateText}</dd>
                  </div>
                  <div className="rounded-xl bg-[#F8F5F1] p-4">
                    <dt className="text-sm text-[#766D75]">نوع المكان</dt>
                    <dd className="mt-1 font-bold">{locationLabels[currentEvent.locationType] || currentEvent.locationType}</dd>
                  </div>
                  <div className="rounded-xl bg-[#F8F5F1] p-4">
                    <dt className="text-sm text-[#766D75]">الموقع</dt>
                    <dd className="mt-1 font-bold">{currentEvent.locationDetails || 'سيُعلن عن المكان'}</dd>
                  </div>
                  {organizerName && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">الجهة المنظمة</dt><dd className="mt-1 font-bold">{organizerName}</dd></div>}
                  {currentEvent.host?.name && currentEvent.group?.title && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">الميسّر</dt><dd className="mt-1 font-bold">{currentEvent.host.name}</dd></div>}
                  {currentEvent.capacity !== null && currentEvent.capacity !== undefined && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">المقاعد</dt><dd className="mt-1 font-bold">{currentEvent.attendees_count ?? 0} من {currentEvent.capacity}</dd></div>}
                </dl>

                <section className="mt-8 rounded-2xl border border-[#E9DCCB] bg-[#FFFEFC] p-4 sm:p-6" aria-labelledby="event-registration-title">
                  <h2 id="event-registration-title" className="text-xl font-bold">التسجيل في الفعالية</h2>
                  {isAuthenticated && !registrationKnown && (
                    <div className="mt-3 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="alert">
                      <p>لم نتمكن من التحقق من حالة تسجيلك، لذلك لن نرسل طلب تسجيل مكرر.</p>
                      <button className="mt-2 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة التحقق</button>
                    </div>
                  )}
                  {isRegistered ? (
                    <div className="mt-4">
                      <p className="rounded-xl bg-[#EEF3ED] p-4 font-semibold leading-7 text-[#49654F]" role="status">أنت مسجل في هذه الفعالية. نتطلع إلى لقائك!</p>
                      <button className="mt-3 rounded-xl border border-[#B85C52] px-5 py-3 font-bold text-[#8F433C] hover:bg-[#FFF4F1] disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={unregistrationLoading} onClick={() => { setRegistrationError(''); setConfirmUnregistration(true) }}>
                        إلغاء الانضمام
                      </button>
                    </div>
                  ) : !isAuthenticated ? (
                    <div>
                      <p className="mt-3 leading-7 text-[#645D65]">سجّل الدخول للانضمام إلى هذه الفعالية.</p>
                      <button className="mt-4 rounded-xl bg-[#805F7D] px-5 py-3 font-bold text-white hover:bg-[#49324F]" type="button" onClick={registerForEvent}>سجّل الدخول للتسجيل</button>
                    </div>
                  ) : registrationKnown ? (
                    <button className="mt-4 rounded-xl bg-[#805F7D] px-5 py-3 font-bold text-white hover:bg-[#49324F] disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={registrationLoading} onClick={registerForEvent}>
                      {registrationLoading ? 'جارٍ تسجيلك…' : 'سجّل في الفعالية'}
                    </button>
                  ) : null}
                  {registrationMessage && <p className="mt-4 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">{registrationMessage}</p>}
                  {registrationError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{registrationError}</p>}
                </section>
              </div>
            </article>
          </>
        )}
      </main>
      <Footer />
      {confirmUnregistration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A28]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !unregistrationLoading) setConfirmUnregistration(false) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="unregister-event-title" aria-describedby="unregister-event-description">
            <h2 id="unregister-event-title" className="text-xl font-bold">تأكيد إلغاء الانضمام</h2>
            <p id="unregister-event-description" className="mt-3 leading-7 text-[#645D65]">هل تريد إلغاء تسجيلك في هذه الفعالية؟ سيُلغى تسجيل حسابك فقط.</p>
            {registrationError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">{registrationError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-[#D8C9B8] px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={unregistrationLoading} onClick={() => setConfirmUnregistration(false)}>العودة</button>
              <button className="flex-1 rounded-xl bg-[#8F433C] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={unregistrationLoading} onClick={unregisterFromEvent}>{unregistrationLoading ? 'جارٍ إلغاء الانضمام…' : 'تأكيد الإلغاء'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
