import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'
import JoinMeetingButton from '../../components/meetings/JoinMeetingButton.jsx'
import { getConsultationModeLabel } from '../../components/specialists/consultationModes.js'

const statusLabels = {
  Confirmed: 'مؤكد',
  Canceled: 'ملغى',
  Completed: 'مكتمل',
}

function formatBookingDate(value) {
  if (!value) return 'غير محدد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function SpecialistBookingsPage() {
  const [bookings, setBookings] = useState([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const searchTimer = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(searchTimer)
  }, [search])

  useEffect(() => {
    if (search !== debouncedSearch) return undefined

    let isCurrent = true

    async function loadBookings() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/specialist/bookings', {
          params: {
            search: debouncedSearch.trim() || undefined,
            status: status || undefined,
            page,
          },
        })
        const pageData = response.data?.data

        if (!isCurrent) return

        setBookings(Array.isArray(pageData?.data) ? pageData.data : [])
        setPagination({
          currentPage: Number(pageData?.current_page || page),
          lastPage: Number(pageData?.last_page || 1),
          total: Number(pageData?.total || 0),
        })
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.response?.data?.message || 'تعذر تحميل الحجوزات حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadBookings()

    return () => {
      isCurrent = false
    }
  }, [search, debouncedSearch, status, page, retryCount])

  function changeSearch(event) {
    setSearch(event.target.value)
    setPage(1)
  }

  function changeStatus(event) {
    setStatus(event.target.value)
    setPage(1)
  }

  return (
    <SpecialistLayout>
      <div>
        <p className="font-semibold text-wanas-coral">متابعة المواعيد</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">الحجوزات</h1>
        <p className="mt-2 leading-7 text-wanas-muted">راجع حجوزات الأعضاء وتفاصيل مواعيدهم.</p>

        <section className="mt-5 grid gap-4 rounded-2xl border border-wanas-line bg-white p-4 sm:grid-cols-2 sm:p-5">
          <label className="block text-sm font-semibold text-wanas-plum">
            البحث
            <input
              className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none"
              type="search"
              value={search}
              onChange={changeSearch}
              placeholder="ابحث برقم الحجز أو اسم العضو أو بريده"
            />
          </label>
          <label className="block text-sm font-semibold text-wanas-plum">
            حالة الحجز
            <select
              className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none"
              value={status}
              onChange={changeStatus}
            >
              <option value="">الكل</option>
              <option value="Confirmed">مؤكد</option>
              <option value="Canceled">ملغى</option>
              <option value="Completed">مكتمل</option>
            </select>
          </label>
        </section>

        {!loading && !error && (
          <p className="mt-4 text-sm text-wanas-muted" aria-live="polite">
            إجمالي الحجوزات: {pagination.total}
          </p>
        )}

        {loading && <p className="mt-5 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل الحجوزات…</p>}

        {!loading && error && (
          <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>
              إعادة المحاولة
            </button>
          </section>
        )}

        {!loading && !error && bookings.length === 0 && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-wanas-plum">لا توجد حجوزات مطابقة</h2>
            <p className="mt-2 text-wanas-muted">جرّب تغيير البحث أو حالة الحجز.</p>
          </section>
        )}

        {!loading && !error && bookings.length > 0 && (
          <section className="mt-5 grid gap-4 lg:grid-cols-2" aria-label="قائمة الحجوزات">
            {bookings.map((booking) => {
              const startTime = booking.slot?.startTime || booking.startsAt
              const endTime = booking.slot?.endTime || booking.endsAt

              return (
                <article className="rounded-2xl border border-wanas-line bg-white p-5 shadow-sm" key={booking.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-wanas-coral">الحجز رقم {booking.id}</p>
                      <h2 className="mt-1 text-lg font-bold text-wanas-plum">{booking.user?.name || 'اسم العضو غير متاح'}</h2>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${booking.status === 'Confirmed' ? 'bg-[#EEF3ED] text-[#49654F]' : booking.status === 'Canceled' ? 'bg-[#FFF4F1] text-[#8F433C]' : 'bg-[#F4EEF3] text-wanas-plum'}`}>
                      {statusLabels[booking.status] || booking.status || 'حالة غير محددة'}
                    </span>
                  </div>

                  {booking.user?.email && <p className="mt-2 break-all text-sm text-wanas-muted" dir="ltr">{booking.user.email}</p>}

                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-wanas-cream p-3"><dt className="text-xs text-wanas-muted">نوع الاستشارة</dt><dd className="mt-1 text-sm font-semibold">{getConsultationModeLabel(booking.consultationMode)}</dd></div>
                    <div className="rounded-xl bg-wanas-cream p-3">
                      <dt className="text-xs text-wanas-muted">بداية الموعد</dt>
                      <dd className="mt-1 text-sm font-semibold">{formatBookingDate(startTime)}</dd>
                    </div>
                    <div className="rounded-xl bg-wanas-cream p-3">
                      <dt className="text-xs text-wanas-muted">نهاية الموعد</dt>
                      <dd className="mt-1 text-sm font-semibold">{formatBookingDate(endTime)}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-3">
                  <JoinMeetingButton booking={booking} />
                  <Link
                    className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-wanas-lavender px-4 text-sm font-bold text-wanas-plum hover:border-wanas-coral hover:text-wanas-coral"
                    to={`/specialist/bookings/${booking.id}`}
                  >
                    عرض التفاصيل
                  </Link>
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {!loading && !error && pagination.lastPage > 1 && (
          <nav className="mt-6 flex items-center justify-center gap-4" aria-label="صفحات الحجوزات">
            <button
              className="min-h-10 rounded-lg border border-wanas-lavender px-4 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => setPage((currentPage) => currentPage - 1)}
              disabled={page <= 1}
            >
              السابقة
            </button>
            <span className="text-sm text-wanas-muted">صفحة {pagination.currentPage} من {pagination.lastPage}</span>
            <button
              className="min-h-10 rounded-lg border border-wanas-lavender px-4 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => setPage((currentPage) => currentPage + 1)}
              disabled={page >= pagination.lastPage}
            >
              التالية
            </button>
          </nav>
        )}
      </div>
    </SpecialistLayout>
  )
}

export default SpecialistBookingsPage
