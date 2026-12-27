import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

const statusLabels = {
  Draft: 'مسودة',
  Published: 'منشورة',
  Canceled: 'ملغاة',
}

function formatEventDate(dateValue) {
  if (!dateValue) return 'غير محدد'

  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return 'غير محدد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function FacilitatorEventsPage() {
  const location = useLocation()
  const [events, setEvents] = useState([])
  const [groups, setGroups] = useState([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [groupId, setGroupId] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [groupsError, setGroupsError] = useState('')

  useEffect(() => {
    const searchTimer = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(searchTimer)
  }, [search])

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      setGroupsLoading(true)
      setGroupsError('')

      try {
        const firstResponse = await api.get('/facilitator/groups', { params: { page: 1 } })
        const firstPage = firstResponse.data
        let allGroups = Array.isArray(firstPage?.data) ? firstPage.data : []
        const lastGroupPage = Number(firstPage?.last_page || 1)

        for (let nextPage = 2; nextPage <= lastGroupPage; nextPage += 1) {
          const response = await api.get('/facilitator/groups', { params: { page: nextPage } })
          allGroups = [...allGroups, ...(Array.isArray(response.data?.data) ? response.data.data : [])]
        }

        if (isCurrent) setGroups(allGroups)
      } catch (requestError) {
        if (isCurrent) {
          setGroupsError(requestError.response?.data?.message || 'تعذر تحميل قائمة القروبات للتصفية.')
        }
      } finally {
        if (isCurrent) setGroupsLoading(false)
      }
    }

    loadGroups()

    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    if (search !== debouncedSearch) return undefined

    let isCurrent = true

    async function loadEvents() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/facilitator/events', {
          params: {
            search: debouncedSearch.trim() || undefined,
            groupId: groupId || undefined,
            status: status || undefined,
            page,
          },
        })
        const pageData = response.data

        if (!isCurrent) return

        setEvents(Array.isArray(pageData?.data) ? pageData.data : [])
        setPagination({
          currentPage: Number(pageData?.current_page || page),
          lastPage: Number(pageData?.last_page || 1),
          total: Number(pageData?.total || 0),
        })
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.response?.data?.message || 'تعذر تحميل فعالياتك حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvents()

    return () => {
      isCurrent = false
    }
  }, [search, debouncedSearch, groupId, status, page, retryCount])

  function changeSearch(event) {
    setSearch(event.target.value)
    setPage(1)
  }

  function changeGroup(event) {
    setGroupId(event.target.value)
    setPage(1)
  }

  function changeStatus(event) {
    setStatus(event.target.value)
    setPage(1)
  }

  const hasFilters = Boolean(search.trim() || groupId || status)

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold text-wanas-coral">إدارة فعاليات مجموعاتك</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum">فعالياتي</h1>
          </div>
          <Link className="rounded-xl bg-wanas-plum px-5 py-3 text-center font-bold text-white hover:bg-wanas-plum-deep" to="/facilitator/events/new">إنشاء فعالية</Link>
        </div>

        {location.state?.message && <p className="mt-5 rounded-xl bg-[#EEF3ED] p-4 text-[#49654F]" role="status">{location.state.message}</p>}

        <div className="mt-6 grid gap-4 rounded-2xl border border-wanas-line bg-wanas-cream p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-semibold text-wanas-plum">
            ابحث عن فعالية
            <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" type="search" value={search} onChange={changeSearch} maxLength={200} placeholder="اكتب عنوان الفعالية" />
          </label>
          <label className="text-sm font-semibold text-wanas-plum">
            القروب
            <select className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" value={groupId} onChange={changeGroup}>
              <option value="">كل القروبات</option>
              {groups.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-wanas-plum">
            الحالة
            <select className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" value={status} onChange={changeStatus}>
              <option value="">كل الحالات</option>
              <option value="Draft">مسودة</option>
              <option value="Published">منشورة</option>
              <option value="Canceled">ملغاة</option>
            </select>
          </label>
          {groupsLoading && <p className="text-sm text-wanas-muted" role="status">جارٍ تحميل القروبات…</p>}
          {groupsError && <p className="text-sm text-[#8F433C]" role="alert">{groupsError}</p>}
        </div>

        {!loading && !error && <p className="mt-5 text-sm text-wanas-muted">إجمالي النتائج: {pagination.total}</p>}
        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل الفعاليات…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && events.length === 0 && (
          <p className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-8 text-center text-wanas-muted">
            {hasFilters ? 'لا توجد فعاليات تطابق خيارات البحث.' : 'لا توجد فعاليات حالياً.'}
          </p>
        )}
        {!loading && !error && events.length > 0 && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {events.map((event) => (
              <article className="flex flex-col rounded-2xl border border-wanas-line bg-wanas-cream p-5" key={event.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-wanas-coral">{event.group?.title || 'قروب غير متاح'}</p>
                    <h2 className="mt-1 text-xl font-bold text-wanas-plum">{event.title}</h2>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-wanas-plum">{statusLabels[event.status] || event.status}</span>
                </div>
                {event.description && <p className="mt-3 line-clamp-3 leading-7 text-wanas-muted">{event.description}</p>}
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-wanas-muted">البداية</dt><dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.startsAt)}</dd></div>
                  <div><dt className="text-wanas-muted">النهاية</dt><dd className="mt-1 font-semibold text-wanas-plum">{formatEventDate(event.endsAt)}</dd></div>
                  <div><dt className="text-wanas-muted">عدد الحضور</dt><dd className="mt-1 font-semibold text-wanas-plum">{event.attendees_count ?? 0}</dd></div>
                </dl>
                <Link className="mt-5 self-start rounded-xl bg-wanas-plum px-4 py-2.5 text-sm font-bold text-white hover:bg-wanas-plum-deep" to={`/facilitator/events/${event.id}`}>تفاصيل الفعالية</Link>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && pagination.lastPage > 1 && (
          <nav className="mt-7 flex flex-wrap items-center justify-center gap-3" aria-label="صفحات فعالياتي">
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage <= 1} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
            <span className="text-sm text-wanas-muted">صفحة {pagination.currentPage} من {pagination.lastPage}</span>
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
          </nav>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorEventsPage
