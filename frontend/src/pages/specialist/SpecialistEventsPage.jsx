import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useLocation } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'

const statusLabels = {
  Draft: 'مسودة',
  Published: 'منشورة',
  Canceled: 'ملغاة',
}

const locationTypeLabels = {
  online: 'عن بُعد',
  indoor: 'داخل مكان',
  outdoor: 'في الخارج',
}

function formatEventDate(value) {
  if (!value) return 'غير محدد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getStatusClassName(status) {
  if (status === 'Published') return 'bg-[#EEF3ED] text-[#49654F]'
  if (status === 'Draft') return 'bg-[#F4EEF3] text-wanas-plum'
  return 'bg-[#FFF4F1] text-[#8F433C]'
}

function SpecialistEventsPage() {
  const user = useSelector((state) => state.auth.user)
  const accountStatus = String(user?.status || '').toLowerCase()
  const canCreateEvents = accountStatus === 'active' || accountStatus === 'approved'
  const location = useLocation()
  const [events, setEvents] = useState([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, perPage: 10, total: 0 })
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

    async function loadEvents() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/specialist/events', {
          params: {
            search: debouncedSearch.trim() || undefined,
            status: status || undefined,
            page,
          },
        })
        const pageData = response.data?.data

        if (!isCurrent) return

        setEvents(Array.isArray(pageData?.data) ? pageData.data : [])
        setPagination({
          currentPage: Number(pageData?.current_page || page),
          lastPage: Number(pageData?.last_page || 1),
          perPage: Number(pageData?.per_page || 10),
          total: Number(pageData?.total || 0),
        })
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 401) {
          setError('انتهت جلسة تسجيل الدخول أو تعذر التحقق منها. سجّل الدخول مجدداً ثم حاول.');
        } else if (requestError.response?.status === 403) {
          setError('لا تملك صلاحية الوصول إلى فعاليات الأخصائي.');
        } else {
          setError(requestError.response?.data?.message || 'تعذر تحميل فعالياتك حالياً.');
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvents()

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
        {location.state?.successMessage && (
          <p className="mb-4 rounded-xl border border-[#C9D9C9] bg-[#EEF3ED] p-4 text-sm font-semibold text-[#49654F]" role="status">
            {location.state.successMessage}
          </p>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-semibold text-wanas-coral">فعالياتك المستقلة</p>
            <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">فعالياتي</h1>
            <p className="mt-2 leading-7 text-wanas-muted">تابع الفعاليات التي أنشأتها وأعداد الحضور.</p>
          </div>
          {canCreateEvents ? (
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-wanas-plum px-5 font-bold text-white hover:bg-wanas-plum-deep"
              to="/specialist/events/new"
            >
              إنشاء فعالية
            </Link>
          ) : (
            <button
              className="min-h-11 cursor-not-allowed rounded-lg bg-wanas-plum/50 px-5 font-bold text-white"
              type="button"
              disabled
              title="إنشاء الفعاليات متاح بعد تفعيل حساب الأخصائي."
            >
              إنشاء فعالية
            </button>
          )}
        </div>

        {!canCreateEvents && (
          <p className="mt-3 text-sm text-wanas-muted" role="note">
            إنشاء الفعاليات متاح بعد تفعيل حساب الأخصائي.
          </p>
        )}

        <section className="mt-5 grid gap-4 rounded-2xl border border-wanas-line bg-white p-4 sm:grid-cols-2 sm:p-5">
          <label className="block text-sm font-semibold text-wanas-plum">
            البحث عن فعالية
            <input
              className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none"
              type="search"
              value={search}
              onChange={changeSearch}
              placeholder="ابحث بالعنوان أو الوصف"
            />
          </label>
          <label className="block text-sm font-semibold text-wanas-plum">
            حالة الفعالية
            <select
              className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none"
              value={status}
              onChange={changeStatus}
            >
              <option value="">الكل</option>
              <option value="Draft">مسودة</option>
              <option value="Published">منشورة</option>
              <option value="Canceled">ملغاة</option>
            </select>
          </label>
        </section>

        {!loading && !error && (
          <p className="mt-4 text-sm text-wanas-muted" aria-live="polite">
            إجمالي الفعاليات: {pagination.total}
          </p>
        )}

        {loading && <p className="mt-5 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل الفعاليات…</p>}

        {!loading && error && (
          <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button
              className="mt-3 font-bold underline"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              إعادة المحاولة
            </button>
          </section>
        )}

        {!loading && !error && events.length === 0 && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-wanas-plum">لا توجد فعاليات مطابقة</h2>
            <p className="mt-2 text-wanas-muted">جرّب تغيير البحث أو حالة الفعالية.</p>
          </section>
        )}

        {!loading && !error && events.length > 0 && (
          <section className="mt-5 grid gap-4 lg:grid-cols-2" aria-label="قائمة فعالياتي">
            {events.map((event) => (
              <article className="flex h-full flex-col rounded-2xl border border-wanas-line bg-white p-5 shadow-sm" key={event.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-wanas-coral">فعالية رقم {event.id}</p>
                    <h2 className="mt-1 text-lg font-bold text-wanas-plum">{event.title}</h2>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${getStatusClassName(event.status)}`}>
                    {statusLabels[event.status] || event.status || 'حالة غير محددة'}
                  </span>
                </div>

                {event.description && <p className="mt-3 line-clamp-3 leading-7 text-wanas-muted">{event.description}</p>}

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">تاريخ ووقت البداية</dt>
                    <dd className="mt-1 text-sm font-semibold">{formatEventDate(event.startsAt)}</dd>
                  </div>
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">نوع المكان</dt>
                    <dd className="mt-1 text-sm font-semibold">{locationTypeLabels[event.locationType] || event.locationType || 'غير محدد'}</dd>
                  </div>
                  <div className="rounded-xl bg-wanas-cream p-3 sm:col-span-2">
                    <dt className="text-xs text-wanas-muted">الموقع</dt>
                    <dd className="mt-1 text-sm font-semibold">{event.locationDetails || 'غير محدد'}</dd>
                  </div>
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">السعة</dt>
                    <dd className="mt-1 text-sm font-semibold">{event.capacity ?? 'غير محددة'}</dd>
                  </div>
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">عدد الحضور</dt>
                    <dd className="mt-1 text-sm font-semibold">{event.attendees_count ?? 0}</dd>
                  </div>
                </dl>

                <div className="mt-auto border-t border-wanas-line pt-4">
                  <Link
                    className="inline-flex min-h-10 items-center rounded-lg border border-wanas-lavender px-4 text-sm font-bold text-wanas-plum hover:border-wanas-coral hover:text-wanas-coral"
                    to={`/specialist/events/${event.id}`}
                  >
                    عرض التفاصيل
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}

        {!loading && !error && pagination.lastPage > 1 && (
          <nav className="mt-6 flex items-center justify-center gap-4" aria-label="صفحات الفعاليات">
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

export default SpecialistEventsPage
