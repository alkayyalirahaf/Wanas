import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'

export default function MyGroupsPage() {
  const [memberships, setMemberships] = useState([])
  const [page, setPage] = useState(1)
  const [loadedPage, setLoadedPage] = useState(0)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1 })
  const [error, setError] = useState('')
  const loading = loadedPage !== page

  useEffect(() => {
    let isCurrent = true
    axiosInstance.get('/my-groups', { params: { page } })
      .then((response) => {
        if (!isCurrent) return
        const items = Array.isArray(response.data?.data) ? response.data.data : []
        setMemberships(items.filter((membership) => ['Active', 'Pending'].includes(membership.status) && membership.group))
        setPagination({ current_page: response.data?.current_page || page, last_page: response.data?.last_page || 1 })
        setError('')
      })
      .catch((requestError) => {
        if (isCurrent) setError(getApiError(requestError))
      })
      .finally(() => { if (isCurrent) setLoadedPage(page) })

    return () => { isCurrent = false }
  }, [page])

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/groups">← استكشف المجموعات</Link>
        <header className="mt-6 max-w-3xl">
          <p className="font-semibold text-[#A35F56]">مساحاتك في وَنس</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">مجموعاتي</h1>
          <p className="mt-3 leading-8 text-[#645D65]">المجموعات التي انضممت إليها والطلبات التي ما زالت قيد المراجعة.</p>
        </header>

        {loading ? (
          <div className="mt-8 rounded-2xl border border-[#E9DCCB] bg-white p-8 text-center text-[#645D65]" role="status">جارٍ تحميل مجموعاتك…</div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-6 text-center text-[#8F433C]" role="alert">{error}</div>
        ) : memberships.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#E9DCCB] bg-white p-8 text-center">
            <h2 className="text-xl font-bold">لا توجد مجموعات مرتبطة بحسابك حتى الآن</h2>
            <p className="mt-2 text-[#645D65]">يمكنك استكشاف المجموعات وإرسال طلب انضمام إلى ما يناسبك.</p>
            <Link className="mt-5 inline-flex rounded-xl bg-[#49324F] px-5 py-3 font-semibold text-white hover:bg-[#38263D]" to="/groups">استكشف المجموعات</Link>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {memberships.map((membership) => (
                <article key={membership.id} className="overflow-hidden rounded-2xl border border-[#E9DCCB] bg-white shadow-sm">
                  {membership.group.coverImageUrl && <img className="h-44 w-full object-cover" src={membership.group.coverImageUrl} alt="" />}
                  <div className="p-5">
                    <h2 className="text-xl font-bold">{membership.group.title}</h2>
                    <p className="mt-2 line-clamp-3 leading-7 text-[#645D65]">{membership.group.description}</p>
                    <p className={`mt-4 rounded-lg px-3 py-2 text-sm font-semibold ${membership.status === 'Pending' ? 'bg-[#FFF5E8] text-[#8C5A22]' : 'bg-[#EEF3ED] text-[#49654F]'}`} role="status">
                      {membership.status === 'Pending' ? 'طلبك قيد المراجعة' : 'أنت عضو في هذه المجموعة'}
                    </p>
                    <Link className="mt-4 inline-flex font-semibold text-[#8F554D] hover:underline" to={`/groups/${membership.group.id}`}>عرض تفاصيل المجموعة ←</Link>
                  </div>
                </article>
              ))}
            </div>
            {pagination.last_page > 1 && (
              <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات مجموعاتي">
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>السابق</button>
                <span className="text-sm text-[#645D65]">صفحة {pagination.current_page} من {pagination.last_page}</span>
                <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= pagination.last_page} onClick={() => setPage((current) => current + 1)}>التالي</button>
              </nav>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
