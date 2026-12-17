import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const pendingBookingRequests = new Map()
const bookingStatusLabels = { Confirmed: 'مؤكد', Completed: 'مكتمل', Canceled: 'ملغي', Refunded: 'مسترد' }
const paymentStatusLabels = { pending: 'قيد الانتظار', succeeded: 'مدفوع', failed: 'فشل الدفع', refunded: 'مسترد' }

function getSharedBookingRequest(key, request) {
  if (!pendingBookingRequests.has(key)) {
    const requestPromise = Promise.resolve()
      .then(request)
      .finally(() => {
        if (pendingBookingRequests.get(key) === requestPromise) pendingBookingRequests.delete(key)
      })
    pendingBookingRequests.set(key, requestPromise)
  }

  return pendingBookingRequests.get(key)
}

function formatDate(value) {
  if (!value) return 'الموعد غير متاح'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'الموعد غير متاح' : new Intl.DateTimeFormat('ar-JO', { dateStyle: 'full', timeStyle: 'short' }).format(date)
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'السعر غير متاح'
  return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 2 }).format(Number(value))
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('ar-JO', { timeStyle: 'short' }).format(date)
}

function getCancellationError(error) {
  const message = error.response?.data?.message || ''
  if (message.includes('more than 24 hours')) return 'لا يمكن إلغاء الموعد خلال آخر 24 ساعة. يجب أن يكون موعد الجلسة بعد أكثر من 24 ساعة.'
  if (message.includes('Only confirmed bookings')) return 'لا يمكن إلغاء هذا الحجز لأنه لم يعد مؤكداً.'
  if (error.response?.status === 404) return 'لم يتم العثور على الحجز ضمن حجوزات حسابك.'
  return getApiError(error)
}

export default function MyBookingsPage() {
  const { token } = useAuth()
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState({ key: '', items: [], currentPage: 1, lastPage: 1, total: 0, error: '' })
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [currentTime, setCurrentTime] = useState(null)
  const cancelLock = useRef(false)
  const pageIsMounted = useRef(false)
  const requestKey = `${token || 'no-token'}:${page}:${retryCount}`
  const loading = result.key !== requestKey
  const bookings = loading ? [] : result.items
  const error = loading ? '' : result.error

  useEffect(() => {
    pageIsMounted.current = true
    return () => { pageIsMounted.current = false }
  }, [])

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setCurrentTime(Date.now()), 0)
    const refreshTimer = window.setInterval(() => setCurrentTime(Date.now()), 60_000)
    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(refreshTimer)
    }
  }, [])

  useEffect(() => {
    let isCurrent = true

    getSharedBookingRequest(requestKey, () => axiosInstance.get('/my-bookings', { params: { page } }))
      .then((response) => {
        if (!isCurrent) return
        const pagination = response.data?.data || {}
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

  async function cancelBooking() {
    if (!bookingToCancel || cancelLock.current) return
    cancelLock.current = true
    setCancelLoading(true)
    setCancelError('')

    try {
      const response = await axiosInstance.post(`/bookings/${bookingToCancel.id}/cancel`, {})
      if (!pageIsMounted.current) return
      const canceledBooking = response.data?.data
      setResult((current) => ({
        ...current,
        items: current.items.map((booking) => booking.id === bookingToCancel.id
          ? { ...booking, status: canceledBooking?.status || 'Canceled' }
          : booking),
      }))
      setSuccessMessage(`تم إلغاء الموعد مع ${bookingToCancel.specialist?.user?.name || 'الأخصائي'} بنجاح.`)
      setBookingToCancel(null)

      // The cancellation response contains the booking but not its updated payment; refresh this page to show the latest payment state.
      if (bookingToCancel.payments?.length) {
        const refreshKey = `${requestKey}:after-cancel:${bookingToCancel.id}`
        getSharedBookingRequest(refreshKey, () => axiosInstance.get('/my-bookings', { params: { page } }))
          .then((refreshResponse) => {
            if (!pageIsMounted.current) return
            const latest = refreshResponse.data?.data || {}
            if (!Array.isArray(latest.data)) return
            setResult((current) => current.key === requestKey ? {
              ...current,
              items: latest.data.map((booking) => booking.id === bookingToCancel.id
                ? { ...booking, status: canceledBooking?.status || 'Canceled' }
                : booking),
            } : current)
          })
          .catch(() => {})
      }
    } catch (requestError) {
      if (pageIsMounted.current) setCancelError(getCancellationError(requestError))
    } finally {
      cancelLock.current = false
      if (pageIsMounted.current) setCancelLoading(false)
    }
  }

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/account/profile">← العودة إلى حسابي</Link>
        <header className="mt-6">
          <p className="font-semibold text-[#A35F56]">مواعيدك المهنية</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">حجوزاتي</h1>
          <p className="mt-3 leading-8 text-[#645D65]">تابع مواعيدك مع الأخصائيين وحالة الدفع المرتبطة بها.</p>
        </header>

        {loading && <p className="mt-8 rounded-2xl bg-white p-8 text-center text-[#645D65]" role="status">جارٍ تحميل حجوزاتك…</p>}
        {!loading && error && (
          <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-4 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </section>
        )}
        {!loading && !error && bookings.length === 0 && <p className="mt-8 rounded-2xl bg-white p-8 text-center leading-7 text-[#645D65]">لا توجد حجوزات لعرضها حالياً.</p>}
        {!loading && successMessage && <p className="mt-6 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">{successMessage}</p>}

        {!loading && !error && bookings.length > 0 && (
          <>
            <p className="mt-6 text-sm text-[#766D75]">لديك {result.total} حجز</p>
            <div className="mt-4 space-y-4">
              {bookings.map((booking) => {
                const specialist = booking.specialist
                const payment = booking.payments?.[0]
                const slotStart = booking.slot?.startTime || booking.startsAt
                const slotEnd = booking.slot?.endTime || booking.endsAt
                const sessionStart = slotStart ? new Date(slotStart) : null
                const hasValidSessionStart = Boolean(sessionStart && !Number.isNaN(sessionStart.getTime()))
                const canCancel = booking.status === 'Confirmed' && currentTime !== null && hasValidSessionStart && sessionStart.getTime() > currentTime + 24 * 60 * 60 * 1000

                return (
                  <article key={booking.id} className="rounded-2xl border border-[#E9DCCB] bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="text-sm font-semibold text-[#A35F56]">الحجز رقم {booking.id}</span>
                        <h2 className="mt-1 text-xl font-bold">{specialist?.user?.name || 'الأخصائي'}</h2>
                        {specialist?.specialty && <p className="mt-1 text-[#805F7D]">{specialist.specialty}</p>}
                      </div>
                      <span className={`rounded-full px-3 py-1 text-sm font-bold ${booking.status === 'Confirmed' ? 'bg-[#EEF3ED] text-[#49654F]' : booking.status === 'Canceled' ? 'bg-[#FFF4F1] text-[#8F433C]' : 'bg-[#F4EEF3] text-[#805F7D]'}`}>
                        {bookingStatusLabels[booking.status] || booking.status || 'حالة غير محددة'}
                      </span>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">الموعد</dt><dd className="mt-1 font-semibold">{formatDate(slotStart)}{formatTime(slotEnd) ? ` — ${formatTime(slotEnd)}` : ''}</dd></div>
                      <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">سعر الحجز</dt><dd className="mt-1 font-semibold">{formatPrice(booking.amount)}</dd></div>
                      {payment?.status && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">حالة الدفع</dt><dd className="mt-1 font-semibold">{paymentStatusLabels[payment.status] || payment.status}</dd></div>}
                      {specialist?.city && <div className="rounded-xl bg-[#F8F5F1] p-4"><dt className="text-sm text-[#766D75]">المدينة</dt><dd className="mt-1 font-semibold">{specialist.city}</dd></div>}
                    </dl>
                    {canCancel && <button className="mt-5 rounded-xl border border-[#B85C52] px-4 py-2.5 font-bold text-[#8F433C] hover:bg-[#FFF4F1]" type="button" onClick={() => { setCancelError(''); setBookingToCancel(booking) }}>إلغاء الموعد</button>}
                    {booking.status === 'Confirmed' && !canCancel && <p className="mt-5 rounded-xl bg-[#FFF5E8] p-3 text-sm leading-6 text-[#8C5A22]" role="status">{!hasValidSessionStart ? 'تعذر التحقق من وقت الموعد، لذلك لا يمكن عرض خيار الإلغاء.' : currentTime === null ? 'جارٍ التحقق من إمكانية إلغاء الموعد…' : 'لا يمكن إلغاء الموعد خلال آخر 24 ساعة من موعد الجلسة.'}</p>}
                  </article>
                )
              })}
            </div>

            {result.lastPage > 1 && (
              <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الحجوزات">
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>السابق</button>
                <span className="text-sm text-[#645D65]">صفحة {result.currentPage} من {result.lastPage}</span>
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= result.lastPage || loading} onClick={() => setPage((current) => current + 1)}>التالي</button>
              </nav>
            )}
          </>
        )}
      </main>
      <Footer />
      {bookingToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A28]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !cancelLoading) setBookingToCancel(null) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="cancel-booking-title" aria-describedby="cancel-booking-description">
            <h2 id="cancel-booking-title" className="text-xl font-bold">تأكيد إلغاء الموعد</h2>
            <p id="cancel-booking-description" className="mt-3 leading-7 text-[#645D65]">هل تريد إلغاء موعدك مع {bookingToCancel.specialist?.user?.name || 'الأخصائي'}؟</p>
            <p className="mt-3 rounded-xl bg-[#FFF5E8] p-4 text-sm leading-7 text-[#8C5A22]">يمكنك إلغاء الموعد قبل أكثر من 24 ساعة من موعد الجلسة. لا يمكن إلغاء الموعد خلال آخر 24 ساعة.</p>
            {cancelError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">{cancelError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-[#D8C9B8] px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={cancelLoading} onClick={() => setBookingToCancel(null)}>العودة</button>
              <button className="flex-1 rounded-xl bg-[#8F433C] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={cancelLoading} onClick={cancelBooking}>{cancelLoading ? 'جارٍ إلغاء الموعد…' : 'تأكيد الإلغاء'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
