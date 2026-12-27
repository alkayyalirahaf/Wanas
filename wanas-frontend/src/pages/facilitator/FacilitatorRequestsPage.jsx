import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

function FacilitatorRequestsPage() {
  const location = useLocation()
  const [requests, setRequests] = useState([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function loadRequests() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/facilitator/requests', { params: { page } })
        const pageData = response.data

        if (!isCurrent) return

        setRequests(Array.isArray(pageData?.data) ? pageData.data : [])
        setPagination({
          currentPage: Number(pageData?.current_page || page),
          lastPage: Number(pageData?.last_page || 1),
          total: Number(pageData?.total || 0),
        })
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.response?.data?.message || 'تعذر تحميل طلبات الانضمام حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadRequests()

    return () => {
      isCurrent = false
    }
  }, [page, retryCount])

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <p className="font-bold text-wanas-coral">متابعة طلبات مجموعاتك</p>
        <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum">طلبات الانضمام</h1>
        {!loading && !error && <p className="mt-3 text-sm text-wanas-muted">إجمالي الطلبات قيد الانتظار: {pagination.total}</p>}

        {location.state?.message && <p className="mt-5 rounded-xl bg-[#EEF3ED] p-4 text-[#49654F]" role="status">{location.state.message}</p>}

        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل طلبات الانضمام…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && requests.length === 0 && (
          <p className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-8 text-center text-wanas-muted">لا توجد طلبات انضمام قيد الانتظار حالياً.</p>
        )}
        {!loading && !error && requests.length > 0 && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {requests.map((request) => (
              <article className="rounded-2xl border border-wanas-line bg-wanas-cream p-5" key={request.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-wanas-coral">{request.group?.title || 'مجموعة غير متاحة'}</p>
                    <h2 className="mt-1 text-xl font-bold text-wanas-plum">{request.user?.name || 'مستخدم غير متاح'}</h2>
                  </div>
                  {request.status && <span className="rounded-full bg-[#FFF5E8] px-3 py-1 text-xs font-bold text-[#8C5A22]">{request.status === 'Pending' ? 'قيد الانتظار' : request.status}</span>}
                </div>
                {request.user?.email && <p className="mt-3 text-sm text-wanas-muted" dir="ltr">{request.user.email}</p>}
                <Link className="mt-5 inline-flex rounded-xl bg-wanas-plum px-4 py-2.5 text-sm font-bold text-white hover:bg-wanas-plum-deep" to={`/facilitator/requests/${request.id}`}>عرض تفاصيل الطلب</Link>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && pagination.lastPage > 1 && (
          <nav className="mt-7 flex flex-wrap items-center justify-center gap-3" aria-label="صفحات طلبات الانضمام">
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage <= 1} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
            <span className="text-sm text-wanas-muted">صفحة {pagination.currentPage} من {pagination.lastPage}</span>
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
          </nav>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorRequestsPage
