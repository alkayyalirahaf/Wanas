import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'
import JoinMeetingButton from '../../components/meetings/JoinMeetingButton.jsx'
import { getConsultationModeLabel } from '../../components/specialists/consultationModes.js'

const statusLabels = {
  Confirmed: 'مؤكد',
  Canceled: 'ملغى',
  Completed: 'مكتمل',
}

const paymentStatusLabels = {
  pending: 'قيد المعالجة',
  succeeded: 'ناجح',
  failed: 'فاشل',
  refunded: 'مسترد',
}

function formatBookingDate(value) {
  if (!value) return 'غير محدد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function formatAmount(value) {
  if (value === null || value === undefined || value === '') return 'غير محدد'
  return new Intl.NumberFormat('ar-JO', { maximumFractionDigits: 2 }).format(Number(value))
}

function SpecialistBookingDetailsPage() {
  const { id } = useParams()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [cancellationReason, setCancellationReason] = useState('')
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadBooking() {
      setLoading(true)
      setError('')
      setNotFound(false)

      if (!/^\d+$/.test(id || '')) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/specialist/bookings/${id}`)
        if (isCurrent) setBooking(response.data?.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(requestError.response?.data?.message || 'تعذر تحميل تفاصيل الحجز حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadBooking()

    return () => {
      isCurrent = false
    }
  }, [id, retryCount, refreshCount])

  async function cancelBooking(event) {
    event.preventDefault()
    if (!booking || booking.status !== 'Confirmed' || cancelLoading) return

    const confirmed = window.confirm('هل أنت متأكد من إلغاء هذا الحجز؟')
    if (!confirmed) return

    setCancelLoading(true)
    setCancelError('')
    setSuccessMessage('')

    const trimmedReason = cancellationReason.trim()
    const requestData = trimmedReason ? { cancellationReason: trimmedReason } : {}

    try {
      const response = await api.put(`/specialist/bookings/${id}/cancel`, requestData)
      setSuccessMessage(response.data?.message || 'تم إلغاء الحجز بنجاح.')
      setRefreshCount((count) => count + 1)
      setCancellationReason('')
    } catch (requestError) {
      const responseMessage = requestError.response?.data?.message || ''

      if (requestError.response?.data?.errors?.cancellationReason?.[0]) {
        setCancelError('سبب الإلغاء غير صالح. اكتب سبباً لا يتجاوز 1000 حرف أو اتركه فارغاً.')
      } else if (responseMessage.toLowerCase().includes('only confirmed')) {
        setCancelError('لا يمكن إلغاء هذا الحجز لأنه لم يعد مؤكداً.')
        setRefreshCount((count) => count + 1)
      } else if (responseMessage.toLowerCase().includes('booking not found')) {
        setCancelError('لم يتم العثور على الحجز. أعد تحميل الصفحة للتحقق من حالته.')
        setRefreshCount((count) => count + 1)
      } else {
        setCancelError('تعذر إلغاء الحجز حالياً. حاول مرة أخرى.')
      }
    } finally {
      setCancelLoading(false)
    }
  }

  const startTime = booking?.slot?.startTime || booking?.startsAt
  const endTime = booking?.slot?.endTime || booking?.endsAt

  return (
    <SpecialistLayout>
      <div>
        <Link className="font-semibold text-wanas-plum hover:text-wanas-coral" to="/specialist/bookings">
          ← العودة إلى الحجوزات
        </Link>

        {loading && <p className="mt-5 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل تفاصيل الحجز…</p>}

        {!loading && notFound && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-7 text-center" role="status">
            <h1 className="text-xl font-extrabold text-wanas-plum">الحجز غير موجود</h1>
            <p className="mt-2 text-wanas-muted">تحقق من رقم الحجز أو ارجع إلى قائمة الحجوزات.</p>
          </section>
        )}

        {!loading && error && (
          <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>
              إعادة المحاولة
            </button>
          </section>
        )}

        {!loading && booking && !notFound && !error && (
          <>
            <header className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 shadow-sm sm:p-7">
              <p className="font-semibold text-wanas-coral">تفاصيل الحجز</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-extrabold text-wanas-plum">الحجز رقم {booking.id}</h1>
                <span className={`rounded-full px-3 py-1 text-sm font-bold ${booking.status === 'Confirmed' ? 'bg-[#EEF3ED] text-[#49654F]' : booking.status === 'Canceled' ? 'bg-[#FFF4F1] text-[#8F433C]' : 'bg-[#F4EEF3] text-wanas-plum'}`}>
                  {statusLabels[booking.status] || booking.status || 'حالة غير محددة'}
                </span>
              </div>
            </header>

            {successMessage && (
              <section className="mt-5 rounded-xl border border-[#C9D8C9] bg-[#F5F8F3] p-4 text-[#49654F]" role="status">
                <p>{successMessage}</p>
                <p className="mt-2 text-sm leading-6">قد يؤدي الإلغاء إلى إلغاء عملية دفع معلّقة أو بدء استرداد. هذه الرسالة لا تؤكد اكتمال الاسترداد.</p>
              </section>
            )}

            <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7">
              <h2 className="text-xl font-bold text-wanas-plum">معلومات العضو والموعد</h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-wanas-cream p-4"><dt className="text-sm text-wanas-muted">نوع الاستشارة</dt><dd className="mt-1 font-semibold">{getConsultationModeLabel(booking.consultationMode)}</dd></div>
                <div className="rounded-xl bg-wanas-cream p-4">
                  <dt className="text-sm text-wanas-muted">اسم العضو</dt>
                  <dd className="mt-1 font-semibold">{booking.user?.name || 'غير متاح'}</dd>
                </div>
                {booking.user?.email && (
                  <div className="rounded-xl bg-wanas-cream p-4">
                    <dt className="text-sm text-wanas-muted">البريد الإلكتروني</dt>
                    <dd className="mt-1 break-all font-semibold" dir="ltr">{booking.user.email}</dd>
                  </div>
                )}
                <div className="rounded-xl bg-wanas-cream p-4">
                  <dt className="text-sm text-wanas-muted">بداية الموعد</dt>
                  <dd className="mt-1 font-semibold">{formatBookingDate(startTime)}</dd>
                </div>
                <div className="rounded-xl bg-wanas-cream p-4">
                  <dt className="text-sm text-wanas-muted">نهاية الموعد</dt>
                  <dd className="mt-1 font-semibold">{formatBookingDate(endTime)}</dd>
                </div>
                <div className="rounded-xl bg-wanas-cream p-4">
                  <dt className="text-sm text-wanas-muted">قيمة الحجز</dt>
                  <dd className="mt-1 font-semibold">{formatAmount(booking.amount)}</dd>
                </div>
                {booking.cancellationReason && (
                  <div className="rounded-xl bg-wanas-cream p-4 sm:col-span-2">
                    <dt className="text-sm text-wanas-muted">سبب الإلغاء</dt>
                    <dd className="mt-1 leading-7">{booking.cancellationReason}</dd>
                  </div>
                )}
              </dl>
              <JoinMeetingButton booking={booking} />
            </section>

            <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7">
              <h2 className="text-xl font-bold text-wanas-plum">معلومات الدفع</h2>
              {Array.isArray(booking.payments) && booking.payments.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {booking.payments.map((payment) => (
                    <article className="rounded-xl bg-wanas-cream p-4" key={payment.id}>
                      <p className="font-semibold text-wanas-plum">عملية دفع #{payment.id}</p>
                      <dl className="mt-3 space-y-2 text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-wanas-muted">المبلغ</dt>
                          <dd className="font-semibold">{formatAmount(payment.amount)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-wanas-muted">الحالة</dt>
                          <dd className="font-semibold">{paymentStatusLabels[payment.status] || payment.status || 'غير محددة'}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-wanas-muted">لا توجد معلومات دفع متاحة لهذا الحجز.</p>
              )}
            </section>

            {booking.status === 'Confirmed' && (
              <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 sm:p-7">
                <h2 className="text-xl font-bold text-[#8F433C]">إلغاء الحجز</h2>
                <p className="mt-2 leading-7 text-wanas-muted">يمكنك كتابة سبب اختياري. قد يحاول النظام إلغاء الدفع المعلّق أو بدء استرداد المبلغ المدفوع.</p>
                {cancelError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]" role="alert">{cancelError}</p>}
                <form className="mt-4" onSubmit={cancelBooking}>
                  <label className="block text-sm font-semibold text-wanas-plum">
                    سبب الإلغاء (اختياري)
                    <textarea
                      className="mt-2 min-h-24 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-2 text-wanas-ink focus:border-wanas-coral focus:outline-none"
                      value={cancellationReason}
                      onChange={(event) => setCancellationReason(event.target.value)}
                      maxLength={1000}
                      disabled={cancelLoading}
                    />
                  </label>
                  <button
                    className="mt-4 min-h-11 rounded-lg bg-[#8F433C] px-5 font-bold text-white hover:bg-[#74362F] disabled:cursor-not-allowed disabled:opacity-60"
                    type="submit"
                    disabled={cancelLoading}
                  >
                    {cancelLoading ? 'جارٍ إلغاء الحجز…' : 'إلغاء الحجز'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </SpecialistLayout>
  )
}

export default SpecialistBookingDetailsPage
