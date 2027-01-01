import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import JoinMeetingButton from '../../components/meetings/JoinMeetingButton.jsx'
import BookingReviewActions from '../../components/reviews/BookingReviewActions.jsx'
import api from '../../services/axios.js'
import { getConsultationModeLabel } from '../../components/specialists/consultationModes.js'

const bookingStatusLabels = {
  Confirmed: 'مؤكد',
  Completed: 'مكتمل',
  Canceled: 'ملغي',
  Refunded: 'مسترد',
}

const paymentStatusLabels = {
  pending: 'قيد الانتظار',
  succeeded: 'مدفوع',
  failed: 'فشل الدفع',
  refunded: 'مسترد',
}

function formatDate(value) {
  if (!value) return 'الموعد غير متاح'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'الموعد غير متاح'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat('ar-JO', { timeStyle: 'short' }).format(date)
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'السعر غير متاح'

  return new Intl.NumberFormat('ar-JO', {
    style: 'currency',
    currency: 'JOD',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function MyBookingsPage() {
  const [bookings, setBookings] = useState([])
  const [ownReviews, setOwnReviews] = useState({})
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewsError, setReviewsError] = useState(false)
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [currentTime, setCurrentTime] = useState(null)

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setCurrentTime(Date.now()), 0)
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60000)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let isCurrent = true

    async function loadBookings() {
      setLoading(true)
      setError('')
      setOwnReviews({})
      setReviewsLoading(false)
      setReviewsError(false)

      try {
        const response = await api.get('/my-bookings', { params: { page } })
        if (!isCurrent) return

        const pagination = response.data?.data || {}
        const rows = Array.isArray(pagination.data) ? pagination.data : []
        setBookings(rows)
        setLastPage(pagination.last_page || 1)
        setTotal(pagination.total || 0)

        const reviewedBookingIds = new Set(rows
          .filter((booking) => booking.reviewEligibility?.hasReviewed === true)
          .map((booking) => String(booking.id)))

        if (reviewedBookingIds.size > 0) {
          setReviewsLoading(true)
          setLoading(false)

          // Only fetch the authenticated author's reviews, and match them to
          // the currently displayed bookings. Do not infer ownership from
          // public anonymous specialist reviews.
          try {
            const matched = {}
            let reviewPage = 1
            let reviewLastPage = 1
            do {
              const response = await api.get('/my-reviews', { params: { page: reviewPage, per_page: 50 } })
              if (!isCurrent) return
              const paginator = response.data?.data
              const reviews = Array.isArray(paginator?.data) ? paginator.data : []
              for (const review of reviews) {
                const bookingId = String(review.bookingId)
                if (review.reviewable_type === 'specialist' && reviewedBookingIds.has(bookingId)) {
                  matched[bookingId] = review
                }
              }
              reviewLastPage = Math.max(1, Number(paginator?.last_page) || 1)
              reviewPage += 1
            } while (Object.keys(matched).length < reviewedBookingIds.size && reviewPage <= reviewLastPage)

            if (isCurrent) setOwnReviews(matched)
          } catch {
            if (isCurrent) setReviewsError(true)
          }
        }
      } catch (requestError) {
        if (isCurrent) setError(requestError.response?.data?.message || 'تعذر تحميل حجوزاتك حالياً.')
      } finally {
        if (isCurrent) {
          setLoading(false)
          setReviewsLoading(false)
        }
      }
    }

    loadBookings()

    return () => {
      isCurrent = false
    }
  }, [page, retryCount])

  async function cancelBooking() {
    if (!bookingToCancel || cancelLoading) return

    setCancelLoading(true)
    setCancelError('')

    try {
      const response = await api.post(`/bookings/${bookingToCancel.id}/cancel`, {})
      const canceledBooking = response.data?.data

      setBookings((currentBookings) => currentBookings.map((booking) => (
        booking.id === bookingToCancel.id
          ? { ...booking, status: canceledBooking?.status || 'Canceled' }
          : booking
      )))
      setSuccessMessage(`تم إلغاء الموعد مع ${bookingToCancel.specialist?.user?.name || 'الأخصائي'} بنجاح.`)
      setBookingToCancel(null)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      const message = requestError.response?.data?.message || ''

      if (message.includes('more than 24 hours')) {
        setCancelError('لا يمكن إلغاء الموعد خلال آخر 24 ساعة. يجب أن يكون موعد الجلسة بعد أكثر من 24 ساعة.')
      } else if (requestError.response?.status === 404) {
        setCancelError('لم يتم العثور على الحجز ضمن حجوزات حسابك.')
      } else if (message.includes('Only confirmed bookings')) {
        setCancelError('لا يمكن إلغاء هذا الحجز لأنه لم يعد مؤكداً.')
      } else {
        setCancelError(message || 'تعذر إلغاء الموعد. حاول مرة أخرى.')
      }
    } finally {
      setCancelLoading(false)
    }
  }

  return (
    <PublicLayout>
      <main className="min-h-[65vh] bg-wanas-cream px-4 py-8 text-wanas-ink sm:px-6 sm:py-12">
        <div className="mx-auto max-w-5xl">
          <Link className="font-semibold text-wanas-plum hover:text-wanas-coral" to="/account/profile">← العودة إلى حسابي</Link>
          <header className="mt-6">
            <p className="font-semibold text-wanas-coral">مواعيدك المهنية</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum sm:text-4xl">حجوزاتي</h1>
            <p className="mt-3 leading-8 text-wanas-muted">تابع مواعيدك مع الأخصائيين وحالة الدفع المرتبطة بها.</p>
          </header>

          {loading && <p className="mt-8 rounded-2xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل حجوزاتك…</p>}
          {!loading && error && (
            <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 text-[#8F433C]" role="alert">
              <p>{error}</p>
              <button className="mt-4 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
            </section>
          )}
          {!loading && !error && bookings.length === 0 && <p className="mt-8 rounded-2xl bg-white p-8 text-center leading-7 text-wanas-muted">لا توجد حجوزات لعرضها حالياً.</p>}
          {!loading && successMessage && <p className="mt-6 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">{successMessage}</p>}

          {!loading && !error && bookings.length > 0 && (
            <>
              <p className="mt-6 text-sm text-wanas-muted">لديك {total} حجز</p>
              <div className="mt-4 space-y-4">
                {bookings.map((booking) => {
                  const specialist = booking.specialist
                  const payment = booking.payments?.[0]
                  const slotStart = booking.slot?.startTime || booking.startsAt
                  const slotEnd = booking.slot?.endTime || booking.endsAt
                  const sessionStart = slotStart ? new Date(slotStart) : null
                  const hasValidStart = Boolean(sessionStart && !Number.isNaN(sessionStart.getTime()))
                  const canCancel = booking.status === 'Confirmed'
                    && currentTime !== null
                    && hasValidStart
                    && sessionStart.getTime() > currentTime + 24 * 60 * 60 * 1000

                  return (
                    <article key={booking.id} className="rounded-2xl border border-wanas-line bg-white p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="text-sm font-semibold text-wanas-coral">الحجز رقم {booking.id}</span>
                          <h2 className="mt-1 text-xl font-bold text-wanas-plum">{specialist?.user?.name || 'الأخصائي'}</h2>
                          {specialist?.specialty && <p className="mt-1 text-wanas-muted">{specialist.specialty}</p>}
                        </div>
                        <span className={`rounded-full px-3 py-1 text-sm font-bold ${booking.status === 'Confirmed' ? 'bg-[#EEF3ED] text-[#49654F]' : booking.status === 'Canceled' ? 'bg-[#FFF4F1] text-[#8F433C]' : 'bg-[#F4EEF3] text-wanas-plum'}`}>
                          {bookingStatusLabels[booking.status] || booking.status || 'حالة غير محددة'}
                        </span>
                      </div>

                      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">نوع الاستشارة</dt><dd className="mt-1 font-semibold">{getConsultationModeLabel(booking.consultationMode)}</dd></div>
                        <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">الموعد</dt><dd className="mt-1 font-semibold">{formatDate(slotStart)}{formatTime(slotEnd) ? ` — ${formatTime(slotEnd)}` : ''}</dd></div>
                        <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">سعر الحجز</dt><dd className="mt-1 font-semibold">{formatPrice(booking.amount)}</dd></div>
                        {payment?.status && <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">حالة الدفع</dt><dd className="mt-1 font-semibold">{paymentStatusLabels[payment.status] || payment.status}</dd></div>}
                        {specialist?.city && <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">المدينة</dt><dd className="mt-1 font-semibold">{specialist.city}</dd></div>}
                      </dl>

                      {canCancel && <button className="mt-5 rounded-xl border border-[#B85C52] px-4 py-2.5 font-bold text-[#8F433C] hover:bg-[#FFF4F1]" type="button" onClick={() => { setCancelError(''); setBookingToCancel(booking) }}>إلغاء الموعد</button>}
                      {booking.status === 'Confirmed' && !canCancel && <p className="mt-5 rounded-xl bg-[#FFF5E8] p-3 text-sm leading-6 text-[#8C5A22]" role="status">{!hasValidStart ? 'تعذر التحقق من وقت الموعد، لذلك لا يمكن عرض خيار الإلغاء.' : currentTime === null ? 'جارٍ التحقق من إمكانية إلغاء الموعد…' : 'لا يمكن إلغاء الموعد خلال آخر 24 ساعة من موعد الجلسة.'}</p>}
                      <JoinMeetingButton booking={booking} />
                      <BookingReviewActions
                        booking={booking}
                        ownReview={ownReviews[String(booking.id)]}
                        reviewsLoading={reviewsLoading}
                        reviewsError={reviewsError}
                        onRefresh={() => setRetryCount((count) => count + 1)}
                        onSuccess={(message) => {
                          setSuccessMessage(message)
                          setRetryCount((count) => count + 1)
                        }}
                      />
                    </article>
                  )
                })}
              </div>

              {lastPage > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الحجوزات">
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
                  <span className="text-sm text-wanas-muted">صفحة {page} من {lastPage}</span>
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= lastPage || loading} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
                </nav>
              )}
            </>
          )}
        </div>
      </main>

      {bookingToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A28]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !cancelLoading) setBookingToCancel(null) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="cancel-booking-title" aria-describedby="cancel-booking-description">
            <h2 id="cancel-booking-title" className="text-xl font-bold text-wanas-plum">تأكيد إلغاء الموعد</h2>
            <p id="cancel-booking-description" className="mt-3 leading-7 text-wanas-muted">هل تريد إلغاء موعدك مع {bookingToCancel.specialist?.user?.name || 'الأخصائي'}؟</p>
            <p className="mt-3 rounded-xl bg-[#FFF5E8] p-4 text-sm leading-7 text-[#8C5A22]">يمكنك إلغاء الموعد قبل أكثر من 24 ساعة من موعد الجلسة. لا يمكن إلغاء الموعد خلال آخر 24 ساعة.</p>
            {cancelError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">{cancelError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-wanas-beige px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={cancelLoading} onClick={() => setBookingToCancel(null)}>العودة</button>
              <button className="flex-1 rounded-xl bg-[#8F433C] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={cancelLoading} onClick={cancelBooking}>{cancelLoading ? 'جارٍ إلغاء الموعد…' : 'تأكيد الإلغاء'}</button>
            </div>
          </section>
        </div>
      )}
    </PublicLayout>
  )
}

export default MyBookingsPage
