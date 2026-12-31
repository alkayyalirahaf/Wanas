import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import JoinEventDialog from '../components/events/JoinEventDialog.jsx'
import api from '../services/axios.js'

const locationLabels = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatEventDate(value, options) {
  if (!value) return 'سيُعلن عن الموعد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'

  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    ...options,
  }).format(date)
}

function EventDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const [registrationLoading, setRegistrationLoading] = useState(false)
  const [unregistrationLoading, setUnregistrationLoading] = useState(false)
  const [confirmUnregistration, setConfirmUnregistration] = useState(false)
  const [confirmRegistration, setConfirmRegistration] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [registrationMessage, setRegistrationMessage] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const isRegistered = event?.isRegistered === true
  const registrationKnown = typeof event?.isRegistered === 'boolean'

  useEffect(() => {
    let isCurrent = true

    async function fetchEvent() {
      setLoading(true)
      setEvent(null)
      setError(false)
      setNotFound(false)
      setImageFailed(false)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get('/events/' + id)
        if (isCurrent) setEvent(response.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(true)
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    fetchEvent()

    return () => {
      isCurrent = false
    }
  }, [id, isAuthenticated, retryCount])

  function handleRegistrationClick() {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        },
      })
      return
    }

    if (registrationLoading || isRegistered || !registrationKnown) return

    setRegistrationError('')
    setRegistrationMessage('')
    setConfirmRegistration(true)
  }

  async function registerForEvent() {
      if (registrationLoading || isRegistered || !registrationKnown) return
      setRegistrationLoading(true)
      setRegistrationError('')
      setRegistrationMessage('')

      try {
        await api.post('/events/' + id + '/register')
        setEvent((currentEvent) => currentEvent ? {
          ...currentEvent,
          isRegistered: true,
          attendees_count: Number(currentEvent.attendees_count || 0) + 1,
        } : currentEvent)
        setConfirmRegistration(false)
        setRegistrationMessage('تم تسجيلك في الفعالية بنجاح. يسعدنا انضمامك!')
      } catch (requestError) {
        const status = requestError.response?.status
        const message = requestError.response?.data?.message?.toLowerCase() || ''

        if (status === 409 && message.includes('already registered')) {
          setEvent((currentEvent) => currentEvent ? { ...currentEvent, isRegistered: true } : currentEvent)
          setConfirmRegistration(false)
          setRegistrationMessage('أنت مسجل بالفعل في هذه الفعالية.')
        } else if (status === 409 && message.includes('fully booked')) {
          setRegistrationError('اكتملت مقاعد هذه الفعالية حالياً.')
        } else if (status === 403) {
          setRegistrationError('يتطلب التسجيل في هذه الفعالية عضوية نشطة في مجموعتها الخاصة.')
        } else {
          setRegistrationError(requestError.response?.data?.message || 'تعذر تسجيلك في الفعالية حالياً.')
        }
      } finally {
        setRegistrationLoading(false)
      }
  }

  async function unregisterFromEvent() {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        },
      })
      return
    }

    if (!isRegistered || unregistrationLoading) return

    setUnregistrationLoading(true)
    setRegistrationError('')
    setRegistrationMessage('')

    try {
      await api.delete('/events/' + id + '/unregister')
      setEvent((currentEvent) => {
        if (!currentEvent) return currentEvent
        return {
          ...currentEvent,
          isRegistered: false,
          attendees_count: Math.max(0, Number(currentEvent.attendees_count || 0) - 1),
        }
      })
      setConfirmUnregistration(false)
      setRegistrationMessage('تم إلغاء تسجيلك في الفعالية بنجاح.')
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setRegistrationError('تعذر العثور على تسجيلك في هذه الفعالية. ربما أُلغي مسبقاً أو لم تعد الفعالية متاحة.')
      } else {
        setRegistrationError(requestError.response?.data?.message || 'تعذر إلغاء التسجيل حالياً.')
      }
    } finally {
      setUnregistrationLoading(false)
    }
  }

  return (
    <PublicLayout>
      <main className="min-h-[60vh] bg-wanas-cream px-4 py-8 text-wanas-plum sm:px-6 sm:py-12">
        <div className="mx-auto max-w-6xl">
          <Link className="inline-flex items-center gap-2 font-bold text-wanas-lavender hover:text-wanas-plum" to="/events">
            <span aria-hidden="true">→</span>
            العودة إلى الفعاليات
          </Link>

          {loading && (
            <p className="mt-8 rounded-2xl border border-wanas-line bg-white px-5 py-12 text-center text-wanas-muted" role="status">
              جارٍ تحميل تفاصيل الفعالية…
            </p>
          )}
          {!loading && error && (
            <section className="mt-8 rounded-2xl border border-[#e6b9b2] bg-[#fff4f1] p-6 text-[#8f433c]" role="alert">
              <h1 className="text-2xl font-bold">تعذر تحميل الفعالية</h1>
              <p className="mt-2 leading-7">حدثت مشكلة أثناء تحميل التفاصيل. حاول مرة أخرى لاحقاً.</p>
            </section>
          )}
          {!loading && notFound && (
            <section className="mt-8 rounded-2xl border border-wanas-line bg-white p-6 text-wanas-muted" role="status">
              <h1 className="text-2xl font-bold text-wanas-plum">لم نعثر على هذه الفعالية</h1>
              <p className="mt-2 leading-7">قد تكون الفعالية غير متاحة أو أن رابطها غير صحيح.</p>
            </section>
          )}
          {!loading && !error && !notFound && event && (
            <article className="mt-7 overflow-hidden rounded-3xl border border-wanas-line bg-white shadow-sm">
              {event.coverImageUrl && !imageFailed && (
                <img
                  className="max-h-[420px] w-full bg-[#f8f5f1] object-cover"
                  src={event.coverImageUrl}
                  alt=""
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                />
              )}
              <div className="p-5 sm:p-8 lg:p-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#f4eef3] px-3 py-1 text-sm font-bold text-wanas-plum">
                    {locationLabels[event.locationType] || 'فعالية وَنَس'}
                  </span>
                  {event.group?.isPrivate && (
                    <span className="rounded-full bg-[#fff5e8] px-3 py-1 text-sm font-bold text-[#8c5a22]">
                      فعالية مجموعة خاصة
                    </span>
                  )}
                </div>

                <h1 className="mt-4 text-3xl leading-tight font-bold sm:text-4xl">{event.title}</h1>
                {event.description && (
                  <p className="mt-5 whitespace-pre-line leading-8 text-wanas-muted">{event.description}</p>
                )}

                <dl className="mt-7 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#f8f5f1] p-4 sm:col-span-2">
                    <dt className="text-sm text-wanas-muted">التاريخ والوقت</dt>
                    <dd className="mt-1 font-bold">
                      {formatEventDate(event.startsAt, { dateStyle: 'full', timeStyle: 'short' })}
                      {event.endsAt && ' — ' + formatEventDate(event.endsAt, { timeStyle: 'short' })}
                    </dd>
                  </div>
                  {event.locationType && (
                    <div className="rounded-xl bg-[#f8f5f1] p-4">
                      <dt className="text-sm text-wanas-muted">نوع المكان</dt>
                      <dd className="mt-1 font-bold">{locationLabels[event.locationType] || event.locationType}</dd>
                    </div>
                  )}
                  {event.locationDetails && (
                    <div className="rounded-xl bg-[#f8f5f1] p-4">
                      <dt className="text-sm text-wanas-muted">الموقع</dt>
                      <dd className="mt-1 font-bold">{event.locationDetails}</dd>
                    </div>
                  )}
                  {event.group?.title && (
                    <div className="rounded-xl bg-[#f8f5f1] p-4">
                      <dt className="text-sm text-wanas-muted">المجموعة المنظمة</dt>
                      <dd className="mt-1 font-bold">{event.group.title}</dd>
                    </div>
                  )}
                  {event.host?.name && (
                    <div className="rounded-xl bg-[#f8f5f1] p-4">
                      <dt className="text-sm text-wanas-muted">{event.group?.title ? 'الميسّر' : 'المضيف'}</dt>
                      <dd className="mt-1 font-bold">{event.host.name}</dd>
                    </div>
                  )}
                  {event.capacity != null && (
                    <div className="rounded-xl bg-[#f8f5f1] p-4">
                      <dt className="text-sm text-wanas-muted">المقاعد</dt>
                      <dd className="mt-1 font-bold">{event.attendees_count ?? 0} من {event.capacity}</dd>
                    </div>
                  )}
                </dl>

                <section className="mt-8 rounded-2xl border border-wanas-line bg-[#fffefc] p-4 sm:p-6" aria-labelledby="event-registration-title">
                  <h2 id="event-registration-title" className="text-xl font-bold">التسجيل في الفعالية</h2>
                  {isAuthenticated && !registrationKnown && (
                    <div className="mt-3 rounded-xl bg-[#fff5e8] p-4 leading-7 text-[#8c5a22]" role="alert">
                      <p>لم نتمكن من التحقق من حالة تسجيلك، لذلك لن نرسل طلب تسجيل مكرر.</p>
                      <button className="mt-2 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة التحقق</button>
                    </div>
                  )}
                  {isRegistered ? (
                    <div className="mt-4">
                      <p className="rounded-xl bg-[#eef3ed] p-4 font-semibold leading-7 text-[#49654f]" role="status">أنت مسجل في هذه الفعالية. نتطلع إلى لقائك!</p>
                      <button className="mt-3 rounded-xl border border-[#b85c52] px-5 py-3 font-bold text-[#8f433c] hover:bg-[#fff4f1] disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={unregistrationLoading} onClick={() => { setRegistrationError(''); setConfirmUnregistration(true) }}>
                        إلغاء الانضمام
                      </button>
                    </div>
                  ) : !isAuthenticated ? (
                    <>
                    <p className="mt-3 leading-7 text-wanas-muted">سجّل الدخول للمتابعة إلى التسجيل في هذه الفعالية.</p>
                      <button className="mt-4 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white transition hover:bg-wanas-plum-deep" type="button" onClick={handleRegistrationClick}>سجّل الدخول للتسجيل</button>
                    </>
                  ) : registrationKnown ? (
                    <button className="mt-4 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white transition hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="button" disabled={registrationLoading} onClick={handleRegistrationClick}>
                      {registrationLoading ? 'جارٍ تسجيلك…' : 'سجّل في الفعالية'}
                    </button>
                  ) : null}
                  {registrationMessage && <p className="mt-4 rounded-xl bg-[#eef3ed] p-4 leading-7 text-[#49654f]" role="status">{registrationMessage}</p>}
                  {registrationError && <p className="mt-4 rounded-xl bg-[#fff4f1] p-4 leading-7 text-[#8f433c]" role="alert">{registrationError}</p>}
                </section>
              </div>
            </article>
          )}
        </div>
      </main>
      {confirmRegistration && event && <JoinEventDialog eventTitle={event.title} loading={registrationLoading} error={registrationError} onCancel={() => { setConfirmRegistration(false); setRegistrationError('') }} onConfirm={registerForEvent} />}
      {confirmUnregistration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241a28]/55 p-4" role="presentation" onMouseDown={(clickEvent) => { if (clickEvent.target === clickEvent.currentTarget && !unregistrationLoading) setConfirmUnregistration(false) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="unregister-event-title" aria-describedby="unregister-event-description">
            <h2 id="unregister-event-title" className="text-xl font-bold">تأكيد إلغاء الانضمام</h2>
            <p id="unregister-event-description" className="mt-3 leading-7 text-wanas-muted">هل تريد إلغاء تسجيلك في هذه الفعالية؟ سيُلغى تسجيل حسابك فقط.</p>
            {registrationError && <p className="mt-4 rounded-xl bg-[#fff4f1] p-3 leading-6 text-[#8f433c]" role="alert">{registrationError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-wanas-beige px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={unregistrationLoading} onClick={() => setConfirmUnregistration(false)}>العودة</button>
              <button className="flex-1 rounded-xl bg-[#8f433c] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={unregistrationLoading} onClick={unregisterFromEvent}>{unregistrationLoading ? 'جارٍ إلغاء الانضمام…' : 'تأكيد الإلغاء'}</button>
            </div>
          </section>
        </div>
      )}
    </PublicLayout>
  )
}

export default EventDetailsPage
