import { useEffect, useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import ReviewList from '../components/reviews/ReviewList.jsx'
import api from '../services/axios.js'
import { getAvailableConsultationModes, getConsultationModeLabel } from '../components/specialists/consultationModes.js'

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'السعر غير متاح'

  return new Intl.NumberFormat('ar-JO', {
    style: 'currency',
    currency: 'JOD',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function PaymentForm({ returnUrl, onPaymentResult }) {
  const stripe = useStripe()
  const elements = useElements()
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [paymentError, setPaymentError] = useState('')

  async function handlePayment(event) {
    event.preventDefault()

    if (!stripe || !elements || paymentLoading) return

    setPaymentLoading(true)
    setPaymentError('')

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      })

      if (result.error) {
        setPaymentError(result.error.message || 'تعذر إتمام محاولة الدفع. يمكنك المحاولة مرة أخرى.')
        onPaymentResult('failed')
      } else if (result.paymentIntent?.status === 'succeeded') {
        onPaymentResult('submitted')
      } else if (result.paymentIntent?.status === 'processing') {
        onPaymentResult('processing')
      } else if (result.paymentIntent?.status === 'canceled') {
        onPaymentResult('canceled')
      } else {
        onPaymentResult('submitted')
      }
    } catch {
      setPaymentError('تعذر الاتصال بخدمة الدفع. يمكنك المحاولة مرة أخرى خلال مهلة الحجز.')
      onPaymentResult('failed')
    } finally {
      setPaymentLoading(false)
    }
  }

  return (
    <form className="mt-5 space-y-4" onSubmit={handlePayment}>
      <PaymentElement options={{ layout: 'tabs' }} />
      {paymentError && (
        <p className="rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">
          {paymentError}
        </p>
      )}
      <button
        className="w-full rounded-xl bg-[#805F7D] px-5 py-3 font-bold text-white transition hover:bg-wanas-plum disabled:cursor-not-allowed disabled:opacity-50"
        type="submit"
        disabled={!stripe || !elements || paymentLoading}
      >
        {paymentLoading ? 'جارٍ معالجة الدفع…' : 'تأكيد الدفع'}
      </button>
    </form>
  )
}

function formatSlotTime(value) {
  const date = new Date(value)

  if (!value || Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

function getDayKey(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return 'unknown'

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Amman',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function formatDayLabel(value) {
  const day = getDayKey(value)
  if (day === 'unknown') return 'يوم غير محدد'
  if (day === getDayKey(new Date())) return 'اليوم'
  if (day === getDayKey(new Date(Date.now() + 24 * 60 * 60 * 1000))) return 'غداً'

  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(new Date(value))
}

function formatDayDate(value) {
  if (getDayKey(value) === 'unknown') return ''

  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    day: 'numeric',
    month: 'numeric',
  }).format(new Date(value))
}

function groupSlotsByDay(slots) {
  const days = []

  for (const slot of slots) {
    const key = getDayKey(slot.startTime)
    let day = days.find((item) => item.key === key)

    if (!day) {
      day = { key, date: slot.startTime, slots: [] }
      days.push(day)
    }

    day.slots.push(slot)
  }

  return days
}

function AvailableSlots({ id, specialist }) {
  const location = useLocation()
  const navigate = useNavigate()
  const auth = useSelector((state) => state.auth)
  const [slots, setSlots] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [dayStart, setDayStart] = useState(0)
  const [selectedSlot, setSelectedSlot] = useState(() => {
    return location.state?.selectedSlot ? String(location.state.selectedSlot) : ''
  })
  const modes = getAvailableConsultationModes(specialist)
  const [chosenMode, setChosenMode] = useState(() => location.state?.consultationMode || '')
  const consultationMode = modes.length === 1 ? modes[0] : modes.includes(chosenMode) ? chosenMode : ''
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [stripeRedirect] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const clientSecret = params.get('payment_intent_client_secret')

    if (!clientSecret) return null

    return {
      clientSecret,
      status: params.get('redirect_status'),
    }
  })
  const [paymentSession, setPaymentSession] = useState(() => {
    if (!stripeRedirect) return null

    return {
      clientSecret: stripeRedirect.clientSecret,
      booking: null,
      payment: null,
      specialistId: id,
    }
  })
  const [paymentStatus, setPaymentStatus] = useState(() => {
    if (stripeRedirect?.status === 'succeeded') return 'submitted'
    if (stripeRedirect?.status === 'processing') return 'processing'
    if (stripeRedirect?.status === 'canceled') return 'canceled'
    return stripeRedirect ? 'failed' : ''
  })
  const [slotsRefreshCount, setSlotsRefreshCount] = useState(0)
  const days = groupSlotsByDay(slots)
  const paymentStageOpen = paymentSession?.specialistId === id
  const showSlots = !paymentStageOpen || paymentStatus === 'failed' || paymentStatus === 'canceled'
  const lastDayStart = Math.max(0, Math.floor((days.length - 1) / 3) * 3)
  const visibleDays = days.slice(dayStart, dayStart + 3)

  useEffect(() => {
    if (!stripeRedirect) return

    navigate(location.pathname, { replace: true })
  }, [location.pathname, navigate, stripeRedirect])

  useEffect(() => {
    let isCurrent = true

    async function fetchSlots() {
      setLoading(true)
      setError(false)

      try {
        const response = await api.get(`/specialists/${id}/slots`, {
          params: { page },
        })

        if (!isCurrent) return

        setSlots(response.data.data || [])
        setLastPage(response.data.last_page || 1)
      } catch {
        if (!isCurrent) return
        setError(true)
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    fetchSlots()

    return () => {
      isCurrent = false
    }
  }, [id, page, slotsRefreshCount])

  async function submitBooking(slotId) {
    if (!slotId || bookingLoading) return
    if (!consultationMode) {
      setBookingError('اختر نوع الاستشارة أولًا.')
      return
    }

    if (!auth.initialized) {
      setBookingError('جارٍ التحقق من حالة تسجيل الدخول. حاول مرة أخرى بعد لحظات.')
      return
    }

    if (!auth.isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            state: {
              selectedSlot: String(slotId),
              consultationMode,
            },
          },
        },
      })
      return
    }

    if (auth.user?.role !== 'member') {
      setBookingError('حجز الجلسات متاح لحسابات الأعضاء فقط.')
      return
    }

    if (!stripePromise) {
      setBookingError('الدفع غير مهيأ حالياً. لم يتم ضبط مفتاح Stripe العام في إعدادات الواجهة.')
      return
    }

    setBookingLoading(true)
    setBookingError('')

    try {
      const response = await api.post('/bookings', {
        slot_id: Number(slotId),
        consultationMode,
      })

      const clientSecret = response.data?.client_secret
      if (!clientSecret) {
        setBookingError('تم إنشاء الحجز، لكن لم تصل بيانات الدفع من الخادم. لا تغلق هذه الصفحة قبل التواصل مع الدعم.')
        return
      }

      setPaymentSession({
        clientSecret,
        booking: response.data?.booking || null,
        payment: response.data?.payment || null,
        specialistId: id,
      })
      setPaymentStatus('')
      setSelectedSlot('')
      setSlotsRefreshCount((count) => count + 1)
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/login', {
          state: {
            from: {
              pathname: location.pathname,
              state: {
                selectedSlot: String(slotId),
                consultationMode,
              },
            },
          },
        })
      } else if (requestError.response?.status === 403) {
        setBookingError('حجز الجلسات متاح لحسابات الأعضاء فقط.')
      } else if (requestError.response?.status === 422) {
        setBookingError(requestError.response?.data?.errors?.consultationMode ? 'نوع الاستشارة المحدد غير متاح. حدّث الصفحة وحاول مرة أخرى.' : 'لم يعد هذا الموعد متاحًا. اختر موعدًا آخر من القائمة.')
        setSlotsRefreshCount((count) => count + 1)
      } else {
        setBookingError('تعذر إنشاء الحجز حالياً. يرجى المحاولة مرة أخرى.')
      }
    } finally {
      setBookingLoading(false)
    }
  }

  return (
    <section className="rounded-3xl border border-wanas-beige bg-white p-5 sm:p-8">
      <h2 className="text-2xl font-bold text-wanas-plum">المواعيد المتاحة</h2>
      <p className="mt-2 leading-7 text-wanas-muted">اختر موعداً متاحاً للمتابعة إلى طلب الحجز.</p>

      {showSlots && (
        <fieldset className="mt-5 rounded-xl border border-wanas-beige p-4">
          <legend className="px-2 text-sm font-bold text-wanas-plum">نوع الاستشارة</legend>
          <div className="flex flex-wrap gap-3">
            {modes.map((mode) => (
              <label key={mode} className="flex items-center gap-2 rounded-lg border border-wanas-beige px-4 py-2 font-semibold text-wanas-plum">
                <input type="radio" name="consultationMode" value={mode} checked={consultationMode === mode} onChange={() => { setChosenMode(mode); setBookingError('') }} disabled={bookingLoading} className="size-4 accent-wanas-plum" />
                {getConsultationModeLabel(mode)}
              </label>
            ))}
          </div>
          {modes.length === 0 && <p className="text-sm text-wanas-muted" role="status">لا توجد أنواع استشارة متاحة حاليًا.</p>}
        </fieldset>
      )}
      {showSlots && loading && <p role="status" className="mt-5 rounded-xl bg-[#F8F5F1] p-5 text-center text-wanas-muted">جارٍ تحميل المواعيد…</p>}
      {showSlots && !loading && error && (
        <div role="alert" className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#974f48]">
          <p>تعذر تحميل المواعيد حالياً.</p>
          <button className="mt-2 font-semibold underline" type="button" onClick={() => setSlotsRefreshCount((count) => count + 1)}>إعادة المحاولة</button>
        </div>
      )}
      {showSlots && !loading && !error && slots.length === 0 && (
        <p className="mt-5 rounded-xl bg-[#F8F5F1] p-5 text-wanas-muted">لا توجد مواعيد متاحة حالياً.</p>
      )}
      {showSlots && !loading && !error && slots.length > 0 && (
        <>
          <div className="mt-6 rounded-2xl border border-wanas-beige bg-[#FFFEFC] p-3 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                aria-label="الأيام السابقة"
                disabled={dayStart === 0}
                onClick={() => {
                  setSelectedSlot('')
                  setBookingError('')
                  setPaymentSession(null)
                  setPaymentStatus('')
                  setDayStart(Math.max(0, dayStart - 3))
                }}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-wanas-beige bg-white text-xl font-bold text-wanas-plum disabled:cursor-not-allowed disabled:opacity-40"
              >
                ‹
              </button>
              <p className="text-center text-sm text-wanas-muted">اختر اليوم والوقت المناسبين لك</p>
              <button
                type="button"
                aria-label="الأيام التالية"
                disabled={dayStart >= lastDayStart}
                onClick={() => {
                  setSelectedSlot('')
                  setBookingError('')
                  setPaymentSession(null)
                  setPaymentStatus('')
                  setDayStart(Math.min(lastDayStart, dayStart + 3))
                }}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-wanas-beige bg-white text-xl font-bold text-wanas-plum disabled:cursor-not-allowed disabled:opacity-40"
              >
                ›
              </button>
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleDays.map((day) => (
                <section key={day.key} className="overflow-hidden rounded-xl border border-wanas-beige bg-white" aria-label={`مواعيد ${formatDayLabel(day.date)}`}>
                  <h3 className="bg-wanas-plum px-3 py-3 text-center font-bold text-white">
                    <span className="block">{formatDayLabel(day.date)}</span>
                    <span className="mt-1 block text-xs font-medium text-white/80">{formatDayDate(day.date)}</span>
                  </h3>
                  <ul className="space-y-2 p-3">
                    {day.slots.map((slot) => (
                      <li
                        key={slot.id}
                        className="list-none"
                        aria-label={`من ${formatSlotTime(slot.startTime)} إلى ${formatSlotTime(slot.endTime)}`}
                      >
                        <button
                          className={`w-full rounded-lg border px-3 py-2.5 text-center font-semibold transition-colors ${String(slot.id) === selectedSlot ? 'border-wanas-coral bg-[#F4E7E0] text-wanas-plum' : 'border-wanas-beige bg-wanas-cream text-wanas-plum hover:border-wanas-lavender hover:bg-[#F4EEF3]'}`}
                          type="button"
                          aria-pressed={String(slot.id) === selectedSlot}
                          onClick={() => {
                            setSelectedSlot(String(slot.id))
                            setBookingError('')
                            setPaymentSession(null)
                            setPaymentStatus('')
                          }}
                        >
                          {formatSlotTime(slot.startTime)}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="px-3 pb-3">
                    <button
                      className="w-full rounded-lg bg-[#805F7D] px-3 py-2.5 font-bold text-white transition hover:bg-wanas-plum disabled:cursor-not-allowed disabled:opacity-45"
                      type="button"
                      disabled={!day.slots.some((slot) => String(slot.id) === selectedSlot) || !consultationMode || bookingLoading || !auth.initialized}
                      onClick={() => submitBooking(selectedSlot)}
                    >
                      {!auth.initialized ? 'جارٍ التحقق…' : bookingLoading ? 'جارٍ الحجز…' : 'احجز'}
                    </button>
                  </div>
                </section>
              ))}
            </div>
            {days.length > 3 && (
              <p className="mt-4 text-center text-sm text-wanas-muted">
                الأيام {dayStart + 1}–{Math.min(dayStart + 3, days.length)} من {days.length}
              </p>
            )}
          </div>
          {lastPage > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm text-wanas-plum">
              <button
                type="button"
                disabled={page === 1 || loading}
                onClick={() => { setSelectedSlot(''); setPaymentSession(null); setPaymentStatus(''); setDayStart(0); setPage(page - 1) }}
                className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50"
              >
                السابق
              </button>
              <span>صفحة {page} من {lastPage}</span>
              <button
                type="button"
                disabled={page === lastPage || loading}
                onClick={() => { setSelectedSlot(''); setPaymentSession(null); setPaymentStatus(''); setDayStart(0); setPage(page + 1) }}
                className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50"
              >
                التالي
              </button>
            </div>
          )}
        </>
      )}
      {bookingError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{bookingError}</p>}
      {paymentStageOpen && (
        <section className="mt-6 rounded-2xl border border-wanas-beige bg-[#FFFEFC] p-4 sm:p-6" aria-label="الدفع">
          <h3 className="text-xl font-bold text-wanas-plum">إتمام الدفع</h3>
          {paymentSession.booking?.id && (
            <p className="mt-2 text-wanas-muted">رقم الحجز: {paymentSession.booking.id}</p>
          )}
          {paymentSession.booking && <p className="mt-2 font-semibold text-wanas-plum">نوع الاستشارة: {getConsultationModeLabel(paymentSession.booking.consultationMode)}</p>}
          {(paymentSession.booking?.startsAt || paymentSession.booking?.endsAt) && (
            <dl className="mt-4 grid gap-3 rounded-xl bg-white p-4 sm:grid-cols-2">
              {paymentSession.booking.startsAt && (
                <div>
                  <dt className="text-sm text-wanas-muted">موعد الجلسة</dt>
                  <dd className="mt-1 font-semibold text-wanas-plum">
                    {new Intl.DateTimeFormat('ar-JO', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(paymentSession.booking.startsAt))}
                  </dd>
                </div>
              )}
              {paymentSession.booking.endsAt && (
                <div>
                  <dt className="text-sm text-wanas-muted">نهاية الجلسة</dt>
                  <dd className="mt-1 font-semibold text-wanas-plum">{formatSlotTime(paymentSession.booking.endsAt)}</dd>
                </div>
              )}
            </dl>
          )}
          {paymentSession.payment?.amount && (
            <p className="mt-1 text-wanas-muted">المبلغ: {formatPrice(paymentSession.payment.amount)}</p>
          )}
          {paymentSession.payment?.status === 'pending' && !paymentStatus && (
            <p className="mt-3 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="status">
              تم إنشاء الحجز، والدفع قيد الانتظار حتى إكمال هذه الخطوة. إنشاء الحجز وحده لا يؤكد اكتمال الدفع.
            </p>
          )}
          {paymentStatus === 'submitted' && (
            <p className="mt-4 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">
              تم إرسال عملية الدفع بنجاح. يتولى النظام تأكيد الحالة النهائية عبر تحديث الخادم، وقد يستغرق ذلك بعض الوقت.
            </p>
          )}
          {paymentStatus === 'processing' && (
            <p className="mt-4 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="status">
              عملية الدفع قيد المعالجة. سيؤكد النظام حالتها النهائية بعد استلام تحديث Stripe.
            </p>
          )}
          {paymentStatus === 'canceled' && (
            <p className="mt-4 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="status">
              أُلغيت محاولة الدفع. يمكنك المحاولة مرة أخرى خلال مهلة الحجز.
            </p>
          )}
          {paymentStatus === 'failed' && (
            <p className="mt-4 rounded-xl bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">
              لم تكتمل محاولة الدفع. يمكنك المحاولة مرة أخرى خلال مهلة الحجز؛ لا يعني ذلك إلغاء الحجز.
            </p>
          )}
          {stripePromise && (!paymentStatus || paymentStatus === 'failed' || paymentStatus === 'canceled') ? (
            <Elements
              key={paymentSession.clientSecret}
              stripe={stripePromise}
              options={{ clientSecret: paymentSession.clientSecret, locale: 'ar' }}
            >
              <PaymentForm
                returnUrl={new URL(location.pathname, window.location.origin).toString()}
                onPaymentResult={setPaymentStatus}
              />
            </Elements>
          ) : !stripePromise ? (
            <p className="mt-4 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="alert">
              مفتاح Stripe العام غير مضبوط. يرجى ضبط المفتاح والمحاولة مرة أخرى.
            </p>
          ) : null}
          <p className="mt-4 text-sm leading-6 text-wanas-muted">
            إنشاء الحجز لا يعني اكتمال الدفع. الخادم هو المرجع النهائي لحالة الدفع.
          </p>
        </section>
      )}
    </section>
  )
}

function SpecialistDetailsPage() {
  const { id } = useParams()
  const [specialist, setSpecialist] = useState(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function fetchSpecialist() {
      setLoading(true)
      setSpecialist(null)
      setImageFailed(false)
      setError(false)
      setNotFound(false)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/specialists/${id}`)
        if (isCurrent) setSpecialist(response.data)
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

    fetchSpecialist()

    return () => {
      isCurrent = false
    }
  }, [id])

  const name = specialist?.user?.name || 'أخصائي'
  const profileImageUrl = specialist?.user?.profileImageUrl
  const imagePath = typeof profileImageUrl === 'string' ? profileImageUrl.split('?')[0] : ''
  const isHeroImage = imagePath === '/images/hero-support.jpg' || imagePath.endsWith('/images/hero-support.jpg')
  const image = isHeroImage ? '' : profileImageUrl
  let price = 'السعر عند التواصل'

  if (specialist?.price != null && specialist.price !== '') {
    price = new Intl.NumberFormat('ar-JO', {
      style: 'currency',
      currency: 'JOD',
      maximumFractionDigits: 2,
    }).format(Number(specialist.price))
  }

  return (
    <PublicLayout>
      <main className="min-h-screen bg-wanas-cream px-4 py-10 text-wanas-ink sm:px-6 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <Link to="/specialists" className="mb-6 inline-block text-sm font-semibold text-wanas-plum hover:text-wanas-coral">
            العودة إلى الأخصائيين
          </Link>

          {loading && <p role="status" className="text-wanas-muted">جارٍ تحميل ملف الأخصائي…</p>}
          {!loading && notFound && (
            <p role="alert" className="text-wanas-muted">لم نعثر على هذا الأخصائي أو أن ملفه غير متاح.</p>
          )}
          {!loading && error && (
            <p role="alert" className="text-[#974f48]">تعذر تحميل ملف الأخصائي حالياً.</p>
          )}
          {!loading && !error && !notFound && specialist && (
            <div className="space-y-6">
              <article className="rounded-2xl border border-wanas-line border-b-4 border-b-wanas-lavender bg-white p-5 sm:p-8">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-wanas-cream bg-wanas-lavender text-3xl font-bold text-wanas-plum">
                    {name[0]}
                    {image && !imageFailed && (
                      <img
                        src={image}
                        alt={name}
                        onError={() => setImageFailed(true)}
                        className="absolute inset-0 size-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-wanas-coral">{specialist.specialty || 'دعم مهني'}</p>
                    <h1 className="mt-1 text-3xl font-extrabold text-wanas-plum">{name}</h1>
                  </div>
                </div>

                {specialist.bio && (
                  <p className="mt-6 leading-8 text-wanas-muted">{specialist.bio}</p>
                )}

                <dl className="mt-6 grid gap-4 border-t border-wanas-line pt-5 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-wanas-muted">المدينة</dt>
                    <dd className="mt-1 font-semibold text-wanas-plum">{specialist.city || 'غير محددة'}</dd>
                  </div>
                  {specialist.supportsClinic !== false && (
                    <div>
                      <dt className="text-wanas-muted">العنوان</dt>
                      <dd className="mt-1 font-semibold text-wanas-plum">{specialist.address || 'غير محدد'}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-wanas-muted">أنواع الاستشارات</dt>
                    <dd className="mt-1 font-semibold text-wanas-plum">{getAvailableConsultationModes(specialist).map(getConsultationModeLabel).join('، ') || 'غير متاح'}</dd>
                  </div>
                  <div>
                    <dt className="text-wanas-muted">سعر الجلسة</dt>
                    <dd className="mt-1 font-semibold text-wanas-plum">{price}</dd>
                  </div>
                </dl>
              </article>
              <AvailableSlots key={id} id={id} specialist={specialist} />
              <ReviewList key={`reviews-${id}`} endpoint={`/specialists/${id}/reviews`} allowReporting title="تقييمات الأخصائي" />
            </div>
          )}
        </div>
      </main>
    </PublicLayout>
  )
}

export default SpecialistDetailsPage
