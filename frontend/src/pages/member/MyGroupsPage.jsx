import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import api from '../../services/axios.js'

function MyGroupsPage() {
  const [groups, setGroups] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/my-groups', { params: { page } })
        if (!isCurrent) return

        setGroups(Array.isArray(response.data?.data) ? response.data.data : [])
        setLastPage(response.data?.last_page || 1)
      } catch (requestError) {
        if (isCurrent) setError(requestError.response?.data?.message || 'تعذر تحميل مجموعاتك حالياً.')
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadGroups()

    return () => {
      isCurrent = false
    }
  }, [page, retryCount])

  return (
    <PublicLayout>
      <main className="min-h-[65vh] bg-wanas-cream px-4 py-10 text-wanas-ink sm:px-6 sm:py-14">
        <div className="mx-auto max-w-7xl">
          <Link className="font-semibold text-wanas-plum hover:text-wanas-coral" to="/groups">← استكشف المجموعات</Link>
          <header className="mt-6 max-w-3xl">
            <p className="font-semibold text-wanas-coral">مساحاتك في وَنس</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum sm:text-4xl">مجموعاتي</h1>
            <p className="mt-3 leading-8 text-wanas-muted">المجموعات التي انضممت إليها والطلبات التي ما زالت قيد المراجعة.</p>
          </header>

          {loading && <p className="mt-8 rounded-2xl border border-wanas-line bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل مجموعاتك…</p>}
          {!loading && error && (
            <div className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 text-[#8F433C]" role="alert">
              <p>{error}</p>
              <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
            </div>
          )}
          {!loading && !error && groups.length === 0 && (
            <section className="mt-8 rounded-2xl border border-wanas-line bg-white p-8 text-center">
              <h2 className="text-xl font-bold text-wanas-plum">لا توجد مجموعات مرتبطة بحسابك حتى الآن</h2>
              <p className="mt-2 text-wanas-muted">يمكنك استكشاف المجموعات وإرسال طلب انضمام إلى ما يناسبك.</p>
              <Link className="mt-5 inline-flex rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep" to="/groups">استكشف المجموعات</Link>
            </section>
          )}
          {!loading && !error && groups.length > 0 && (
            <>
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map((membership) => (
                  <article key={membership.id} className="overflow-hidden rounded-2xl border border-wanas-line bg-white">
                    {membership.group?.coverImageUrl && <img className="h-44 w-full object-cover" src={membership.group.coverImageUrl} alt="" loading="lazy" />}
                    <div className="p-5">
                      <h2 className="text-xl font-bold text-wanas-plum">{membership.group?.title || 'مجموعة وَنس'}</h2>
                      <p className="mt-2 line-clamp-3 leading-7 text-wanas-muted">{membership.group?.description || 'مساحة للتواصل وتبادل الدعم.'}</p>
                      <p className={`mt-4 rounded-lg px-3 py-2 text-sm font-semibold ${membership.status === 'Pending' ? 'bg-[#FFF5E8] text-[#8C5A22]' : 'bg-[#EEF3ED] text-[#49654F]'}`} role="status">
                        {membership.status === 'Pending' ? 'طلبك قيد المراجعة' : 'أنت عضو في هذه المجموعة'}
                      </p>
                      {membership.group?.id && <Link className="mt-4 inline-flex font-semibold text-wanas-plum hover:text-wanas-coral" to={`/groups/${membership.group.id}`}>عرض تفاصيل المجموعة ←</Link>}
                    </div>
                  </article>
                ))}
              </div>

              {lastPage > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات مجموعاتي">
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
                  <span className="text-sm text-wanas-muted">صفحة {page} من {lastPage}</span>
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= lastPage || loading} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
                </nav>
              )}
            </>
          )}
        </div>
      </main>
    </PublicLayout>
  )
}

export default MyGroupsPage
