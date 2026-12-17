import { useEffect, useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null
const pendingGetRequests = new Map()

function getSharedRequest(key, request) {
  if (!pendingGetRequests.has(key)) {
    const requestPromise = Promise.resolve()
      .then(request)
      .finally(() => {
        if (pendingGetRequests.get(key) === requestPromise) pendingGetRequests.delete(key)
      })
    pendingGetRequests.set(key, requestPromise)
  }

  return pendingGetRequests.get(key)
}

function formatTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'وقت غير معروف' : new Intl.DateTimeFormat('ar-JO', { timeZone: 'Asia/Amman', hour: 'numeric', minute: '2-digit', hour12: true }).format(date)
}

function getDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'unknown'
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function formatDayLabel(value) {
  const today = getDateKey(new Date())
  const tomorrow = getDateKey(new Date(Date.now() + 24 * 60 * 60 * 1000))
  const day = getDateKey(value)
  if (day === today) return 'اليوم'
  if (day === tomorrow) return 'غداً'
  return new Intl.DateTimeFormat('ar-JO', { timeZone: 'Asia/Amman', weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(value))
}

function groupSlotsByDay(slots) {
  const days = new Map()
  slots.forEach((slot) => {
    const key = getDateKey(slot.startTime)
    if (!days.has(key)) days.set(key, [])
    days.get(key).push(slot)
  })

  return Array.from(days.entries())
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([key, daySlots]) => ({
      key,
      date: daySlots[0].startTime,
      slots: daySlots.sort((first, second) => new Date(first.startTime) - new Date(second.startTime)),
    }))
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'السعر غير متاح'
  return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 2 }).format(Number(value))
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
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      })

      if (error) {
        setPaymentError(error.message || 'تعذر إتمام محاولة الدفع. يمكنك المحاولة مرة أخرى.')
        onPaymentResult('failed')
      } else if (paymentIntent?.status === 'succeeded') {
        onPaymentResult('submitted')
      } else if (paymentIntent?.status === 'processing') {
        onPaymentResult('processing')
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
      {paymentError && <p className="rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{paymentError}</p>}
      <button
        className="w-full rounded-xl bg-[#805F7D] px-5 py-3 font-bold text-white transition hover:bg-[#49324F] disabled:cursor-not-allowed disabled:opacity-50"
        type="submit"
        disabled={!stripe || !elements || paymentLoading}
      >
        {paymentLoading ? 'جارٍ معالجة الدفع…' : 'تأكيد الدفع'}
      </button>
    </form>
  )
}

export default function SpecialistDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [specialist, setSpecialist] = useState(null)
  const [loadedSpecialistId, setLoadedSpecialistId] = useState(null)
  const [error, setError] = useState('')
  const [slots, setSlots] = useState([])
  const [loadedSlotsId, setLoadedSlotsId] = useState(null)
  const [slotPage, setSlotPage] = useState(1)
  const [slotPagination, setSlotPagination] = useState({ current_page: 1, last_page: 1 })
  const [visibleDayStart, setVisibleDayStart] = useState(0)
  const [slotsError, setSlotsError] = useState('')
  const [selectedSlot, setSelectedSlot] = useState('')
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [stripeRedirect] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const clientSecret = params.get('payment_intent_client_secret')
    return clientSecret ? { clientSecret, status: params.get('redirect_status') } : null
  })
  const [paymentSession, setPaymentSession] = useState(() => stripeRedirect ? {
    clientSecret: stripeRedirect.clientSecret,
    booking: null,
    payment: null,
    specialistId: id,
    returnedFromStripe: true,
  } : null)
  const [paymentStatus, setPaymentStatus] = useState(() => {
    if (stripeRedirect?.status === 'succeeded') return 'submitted'
    if (stripeRedirect?.status === 'processing') return 'processing'
    return stripeRedirect ? 'failed' : ''
  })
  const loading = String(loadedSpecialistId) !== id
  const slotRequestKey = `${id}:${slotPage}`
  const slotsLoading = isAuthenticated && loadedSlotsId !== slotRequestKey
  const groupedDays = groupSlotsByDay(slots)
  const maxVisibleDayStart = Math.max(0, Math.ceil(groupedDays.length / 3 - 1) * 3)
  const currentVisibleDayStart = Math.min(visibleDayStart, maxVisibleDayStart)
  const visibleDays = groupedDays.slice(currentVisibleDayStart, currentVisibleDayStart + 3)

  useEffect(() => {
    if (!stripeRedirect) return

    // Stripe may append the client secret to the return URL; remove it from the address bar immediately.
    navigate(location.pathname, { replace: true })
  }, [location.pathname, navigate, stripeRedirect])

  useEffect(() => {
    let isCurrent = true
    const requests = [
      getSharedRequest(`specialist:${id}`, () => axiosInstance.get(`/specialists/${id}`, { skipAuth: true }))
        .then((response) => ({ response }), (requestError) => ({ requestError }))
        .then((result) => {
          if (!isCurrent) return
          if (result.requestError) {
            setError(getApiError(result.requestError))
            setSpecialist(null)
          } else {
            setSpecialist(result.response.data || null)
            setError('')
          }
          setLoadedSpecialistId(id)
        }),
    ]

    if (isAuthenticated) {
      requests.push(
        getSharedRequest(`slots:${id}:${slotPage}`, () => axiosInstance.get(`/specialists/${id}/slots`, { params: { page: slotPage } }))
          .then((response) => ({ response }), (requestError) => ({ requestError }))
          .then((result) => {
            if (!isCurrent) return
            if (result.requestError) {
              setSlotsError(getApiError(result.requestError))
              setSlots([])
            } else {
              setSlots(Array.isArray(result.response.data?.data) ? result.response.data.data : [])
              setSlotPagination({ current_page: result.response.data?.current_page || slotPage, last_page: result.response.data?.last_page || 1 })
              setSlotsError('')
            }
            setLoadedSlotsId(`${id}:${slotPage}`)
          }),
      )
    }

    Promise.all(requests)

    return () => { isCurrent = false }
  }, [id, isAuthenticated, slotPage])

  async function submitBooking(slotId) {
    if (!slotId || bookingLoading) return
    if (!stripePromise) {
      setBookingError('الدفع غير مهيأ حالياً. يرجى ضبط مفتاح Stripe العام في إعدادات الواجهة أولاً.')
      return
    }
    setBookingLoading(true)
    setBookingError('')
    setPaymentStatus('')
    try {
      const response = await axiosInstance.post('/bookings', { slot_id: Number(slotId) })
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
        returnedFromStripe: false,
      })
      setSelectedSlot('')
      const refreshedSlots = await axiosInstance.get(`/specialists/${id}/slots`, { params: { page: slotPage } })
      setSlots(Array.isArray(refreshedSlots.data?.data) ? refreshedSlots.data.data : [])
      setSlotPagination({ current_page: refreshedSlots.data?.current_page || slotPage, last_page: refreshedSlots.data?.last_page || 1 })
    } catch (requestError) {
      setBookingError(getApiError(requestError))
      if (requestError.response?.status === 422) {
        axiosInstance.get(`/specialists/${id}/slots`, { params: { page: slotPage } })
          .then((response) => {
            setSlots(Array.isArray(response.data?.data) ? response.data.data : [])
            setSlotPagination({ current_page: response.data?.current_page || slotPage, last_page: response.data?.last_page || 1 })
          })
          .catch(() => {})
      }
    } finally {
      setBookingLoading(false)
    }
  }

  function handlePaymentResult(status) {
    setPaymentStatus(status)
  }

  const paymentReturnUrl = new URL(location.pathname, window.location.origin).toString()

  const name = specialist?.user?.name || 'الأخصائي'

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/specialists">← العودة إلى الأخصائيين</Link>
        {loading ? <p className="mt-8 rounded-2xl bg-white p-8 text-center text-[#645D65]" role="status">جارٍ تحميل الملف المهني…</p> : error ? (
          <p className="mt-8 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-6 text-[#8F433C]" role="alert">{error}</p>
        ) : specialist && (
          <>
            <section className="mt-7 grid gap-6 rounded-3xl border border-[#E9DCCB] bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[260px_minmax(0,1fr)]">
              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F8F5F1] p-6 text-center">
                <img className="h-36 w-36 rounded-full border-4 border-white object-cover shadow" src={specialist.user?.profileImageUrl || '/images/hero-support.jpg'} alt={name} onError={(event) => { event.currentTarget.src = '/images/hero-support.jpg' }} />
                <span className="mt-4 rounded-full bg-[#EEF3ED] px-3 py-1 text-sm font-semibold text-[#49654F]">أخصائي معتمد</span>
              </div>
              <div className="self-center">
                <p className="font-semibold text-[#A35F56]">الملف المهني</p>
                <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{name}</h1>
                {specialist.specialty && <p className="mt-2 text-lg font-semibold text-[#805F7D]">{specialist.specialty}</p>}
                {specialist.bio && <p className="mt-5 whitespace-pre-line leading-8 text-[#645D65]">{specialist.bio}</p>}
                <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                  {specialist.city && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">المدينة</dt><dd className="mt-1 font-bold">{specialist.city}</dd></div>}
                  {specialist.address && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">العنوان</dt><dd className="mt-1 font-bold">{specialist.address}</dd></div>}
                  <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">سعر الجلسة</dt><dd className="mt-1 font-bold">{formatPrice(specialist.price)}</dd></div>
                </dl>
              </div>
            </section>

            <section className="mt-6 rounded-3xl border border-[#E9DCCB] bg-white p-5 sm:p-8">
              <h2 className="text-2xl font-bold">المواعيد المتاحة</h2>
              <p className="mt-2 leading-7 text-[#645D65]">اختر موعداً متاحاً للمتابعة إلى طلب الحجز.</p>
              {!isAuthenticated ? (
                <Link className="mt-5 inline-flex rounded-xl bg-[#49324F] px-5 py-3 font-bold text-white hover:bg-[#38263E]" to="/login" state={{ from: { pathname: location.pathname } }}>سجّل الدخول لعرض المواعيد والحجز</Link>
              ) : slotsLoading ? (
                <p className="mt-5 rounded-xl bg-[#F8F5F1] p-5 text-center text-[#645D65]" role="status">جارٍ تحميل المواعيد…</p>
              ) : slotsError ? (
                <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{slotsError}</p>
              ) : slots.length === 0 ? (
                <p className="mt-5 rounded-xl bg-[#F8F5F1] p-5 text-[#645D65]">لا توجد مواعيد متاحة حالياً.</p>
              ) : (
                <>
                  <div className="mt-6 rounded-2xl border border-[#E9DCCB] bg-[#FFFEFC] p-3 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#E9DCCB] bg-white text-xl font-bold text-[#49324F] disabled:cursor-not-allowed disabled:opacity-40" type="button" aria-label="الأيام السابقة" disabled={currentVisibleDayStart === 0} onClick={() => { setSelectedSlot(''); setVisibleDayStart(Math.max(0, currentVisibleDayStart - 3)) }}>‹</button>
                      <p className="text-center text-sm text-[#766D75]">اختر اليوم والوقت المناسبين لك</p>
                      <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#E9DCCB] bg-white text-xl font-bold text-[#49324F] disabled:cursor-not-allowed disabled:opacity-40" type="button" aria-label="الأيام التالية" disabled={currentVisibleDayStart >= maxVisibleDayStart} onClick={() => { setSelectedSlot(''); setVisibleDayStart(Math.min(maxVisibleDayStart, currentVisibleDayStart + 3)) }}>›</button>
                    </div>

                    <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleDays.map((day) => {
                        const dayHasSelection = day.slots.some((slot) => String(slot.id) === selectedSlot)
                        return (
                          <section className="overflow-hidden rounded-xl border border-[#E9DCCB] bg-white" key={day.key} aria-label={`مواعيد ${formatDayLabel(day.date)}`}>
                            <h3 className="bg-[#49324F] px-3 py-3 text-center font-bold text-white">
                              <span className="block">{formatDayLabel(day.date)}</span>
                              <span className="mt-1 block text-xs font-medium text-white/80">{new Intl.DateTimeFormat('ar-JO', { timeZone: 'Asia/Amman', day: 'numeric', month: 'numeric' }).format(new Date(day.date))}</span>
                            </h3>
                            <div className="space-y-2 p-3">
                              {day.slots.map((slot) => (
                                <button
                                  className={`w-full rounded-lg border px-3 py-2.5 text-center font-semibold transition-colors ${String(slot.id) === selectedSlot ? 'border-[#D9785D] bg-[#F4E7E0] text-[#49324F]' : 'border-[#E9DCCB] bg-[#FAF6F0] text-[#49324F] hover:border-[#9B718C] hover:bg-[#F4EEF3]'}`}
                                  key={slot.id}
                                  type="button"
                                  aria-pressed={String(slot.id) === selectedSlot}
                                  onClick={() => { setSelectedSlot(String(slot.id)); setBookingError(''); setPaymentStatus(''); setPaymentSession(null) }}
                                >
                                  {formatTime(slot.startTime)}
                                </button>
                              ))}
                            </div>
                            <div className="px-3 pb-3">
                              <button className="w-full rounded-lg bg-[#805F7D] px-3 py-2.5 font-bold text-white transition hover:bg-[#49324F] disabled:cursor-not-allowed disabled:opacity-45" type="button" disabled={!dayHasSelection || bookingLoading} onClick={() => submitBooking(selectedSlot)}>
                                {bookingLoading && dayHasSelection ? 'جارٍ الحجز…' : 'احجز'}
                              </button>
                            </div>
                          </section>
                        )
                      })}
                    </div>

                    {groupedDays.length > 3 && <p className="mt-4 text-center text-sm text-[#766D75]">الأيام {currentVisibleDayStart + 1}–{Math.min(currentVisibleDayStart + 3, groupedDays.length)} من {groupedDays.length}</p>}
                  </div>

                  {slotPagination.last_page > 1 && (
                    <nav className="mt-5 flex items-center justify-center gap-4" aria-label="صفحات المواعيد">
                      <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={slotPage <= 1 || slotsLoading} onClick={() => { setSelectedSlot(''); setVisibleDayStart(0); setSlotPage((current) => current - 1) }}>مواعيد سابقة</button>
                      <span className="text-sm text-[#645D65]">صفحة {slotPagination.current_page} من {slotPagination.last_page}</span>
                      <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={slotPage >= slotPagination.last_page || slotsLoading} onClick={() => { setSelectedSlot(''); setVisibleDayStart(0); setSlotPage((current) => current + 1) }}>مواعيد تالية</button>
                    </nav>
                  )}
                  {bookingError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{bookingError}</p>}
                </>
              )}
              {paymentSession?.specialistId === id && (
                <section className="mt-6 rounded-2xl border border-[#E9DCCB] bg-[#FFFEFC] p-4 sm:p-6" aria-label="الدفع">
                  <h3 className="text-xl font-bold">إتمام الدفع</h3>
                  {paymentSession.booking?.id && <p className="mt-2 text-[#645D65]">رقم الحجز: {paymentSession.booking.id}</p>}
                  {paymentSession.payment?.amount && <p className="mt-1 text-[#645D65]">المبلغ: {formatPrice(paymentSession.payment.amount)}</p>}
                  {paymentSession.payment?.status === 'pending' && !paymentStatus && <p className="mt-3 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="status">تم إنشاء الحجز، والدفع قيد الانتظار حتى إكمال هذه الخطوة. إنشاء الحجز وحده لا يؤكد اكتمال الدفع.</p>}
                  {paymentStatus === 'submitted' && <p className="mt-4 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">تم إرسال عملية الدفع بنجاح. يتولى النظام تأكيد الحالة النهائية عبر تحديث الخادم، وقد يستغرق ذلك بعض الوقت.</p>}
                  {paymentStatus === 'processing' && <p className="mt-4 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="status">عملية الدفع قيد المعالجة. سيؤكد النظام حالتها النهائية بعد استلام تحديث Stripe.</p>}
                  {paymentStatus === 'failed' && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">لم تكتمل محاولة الدفع. يمكنك المحاولة مرة أخرى خلال مهلة الحجز؛ لا يعني ذلك إلغاء الحجز.</p>}
                  {stripePromise && (!paymentStatus || paymentStatus === 'failed') ? (
                    <Elements key={paymentSession.clientSecret} stripe={stripePromise} options={{ clientSecret: paymentSession.clientSecret, locale: 'ar' }}>
                      <PaymentForm returnUrl={paymentReturnUrl} onPaymentResult={handlePaymentResult} />
                    </Elements>
                  ) : !stripePromise ? (
                    <p className="mt-4 rounded-xl bg-[#FFF5E8] p-4 leading-7 text-[#8C5A22]" role="alert">مفتاح Stripe العام غير مضبوط. لم يتم تخزين بيانات الدفع ويمكنك إعداد المفتاح ثم إعادة المحاولة.</p>
                  ) : null}
                  <p className="mt-4 text-sm leading-6 text-[#766D75]">إنشاء الحجز لا يعني اكتمال الدفع. الخادم هو المرجع النهائي لحالة الدفع.</p>
                </section>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
