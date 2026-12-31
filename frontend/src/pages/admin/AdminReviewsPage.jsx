import { useEffect, useRef, useState } from 'react'
import AdminLayout from '../../components/admin/AdminLayout.jsx'
import AdminReviewCard from '../../components/reviews/AdminReviewCard.jsx'
import ReviewPagination from '../../components/reviews/ReviewPagination.jsx'
import { formatReviewNumber } from '../../components/reviews/reviewNumbers.js'
import api from '../../services/axios.js'

const statusOptions = [['', 'الكل'], ['visible', 'ظاهرة'], ['hidden', 'مخفية'], ['deleted', 'محذوفة من أصحابها']]
const targetOptions = [['', 'الكل'], ['specialist', 'أخصائي'], ['group', 'مجموعة']]

function AdminReviewsPage() {
  const [filters, setFilters] = useState({ target_type: '', status: '', page: 1 })
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const actionInFlight = useRef(false)
  const { page, status, target_type: targetType } = filters
  const requestKey = JSON.stringify([page, status, targetType, revision])
  const current = result?.key === requestKey ? result : null

  useEffect(() => {
    let isCurrent = true

    async function loadReviews() {
      try {
        const response = await api.get('/admin/reviews', {
          params: { page, per_page: 10, status: status || undefined, target_type: targetType || undefined },
        })
        if (!isCurrent) return
        const data = response.data?.data
        const lastPage = Math.max(1, Number(data?.last_page) || 1)
        if (page > lastPage) {
          setFilters((value) => ({ ...value, page: lastPage }))
          return
        }
        setResult({
          key: requestKey,
          reviews: Array.isArray(data?.data) ? data.data : [],
          total: Number(data?.total || 0),
          lastPage,
          error: false,
        })
      } catch {
        if (isCurrent) setResult({ key: requestKey, error: true })
      }
    }

    loadReviews()
    return () => { isCurrent = false }
  }, [page, status, targetType, requestKey])

  function setFilter(name, value) {
    setNotice('')
    setActionError('')
    setFilters((currentFilters) => ({ ...currentFilters, [name]: value, page: name === 'page' ? value : 1 }))
  }

  async function moderate(review, action) {
    if (actionInFlight.current || review.deleted_at) return
    setActionError('')
    setNotice('')

    let body = {}
    if (action === 'hide') {
      const reason = window.prompt('أدخل سبب إخفاء التقييم (بحد أقصى ' + formatReviewNumber(1000) + ' حرف):')
      if (reason === null) return
      if (!reason.trim() || [...reason.trim()].length > 1000) {
        setActionError('سبب الإخفاء مطلوب ويجب ألا يتجاوز ' + formatReviewNumber(1000) + ' حرف.')
        return
      }
      if (!window.confirm('هل تريد إخفاء هذا التقييم من العرض العام؟')) return
      body = { reason: reason.trim() }
    } else if (!window.confirm('هل تريد استعادة ظهور هذا التقييم؟')) return

    actionInFlight.current = true
    setBusy(true)
    try {
      await api.patch(`/admin/reviews/${review.id}/${action}`, body)
      setNotice(action === 'hide' ? 'تم إخفاء التقييم بنجاح.' : 'تمت استعادة ظهور التقييم بنجاح.')
      setRevision((value) => value + 1)
    } catch (requestError) {
      const data = requestError.response?.data
      setActionError(data?.errors?.reason?.[0] || data?.message || 'تعذّر تنفيذ الإجراء. حاول مرة أخرى.')
      if ([404, 409].includes(requestError.response?.status)) setRevision((value) => value + 1)
    } finally {
      actionInFlight.current = false
      setBusy(false)
    }
  }

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <header className="mb-5">
          <p className="text-sm font-bold text-wanas-coral">لوحة الإدارة</p>
          <h1 className="mt-1 text-2xl font-extrabold text-wanas-plum">إدارة التقييمات</h1>
          <p className="mt-2 leading-7 text-wanas-muted">إخفاء التقييمات أو استعادة ظهورها دون تعديل محتواها.</p>
        </header>

        <section className="mb-4 grid gap-3 rounded-xl border border-wanas-line bg-white p-4 sm:grid-cols-2" aria-label="تصفية التقييمات">
          <label className="min-w-0 text-sm font-bold text-wanas-plum">نوع الجهة
            <select className="mt-1 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-sm" disabled={busy} value={targetType} onChange={(event) => setFilter('target_type', event.target.value)}>
              {targetOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-bold text-wanas-plum">حالة التقييم
            <select className="mt-1 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-sm" disabled={busy} value={status} onChange={(event) => setFilter('status', event.target.value)}>
              {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </section>

        {notice && <p className="mb-4 rounded-xl bg-[#eef3ed] p-4 text-[#49654f]" role="status">{notice}</p>}
        {actionError && <p className="mb-4 break-words rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">{actionError}</p>}
        {busy && <p className="mb-4 text-sm text-wanas-muted" role="status">جاري تنفيذ الإجراء...</p>}
        {!current && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted" role="status">جاري تحميل التقييمات...</p>}
        {current?.error && (
          <div className="rounded-xl bg-[#fff4f1] p-5 text-[#8f433c]" role="alert">
            <p>تعذّر تحميل التقييمات.</p>
            <button className="mt-2 min-h-11 font-bold underline" type="button" onClick={() => setRevision((value) => value + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {current && !current.error && (
          <>
            <p className="mb-3 text-sm font-semibold text-wanas-muted">عدد التقييمات: {formatReviewNumber(current.total)}</p>
            {current.reviews.length === 0 ? <p className="rounded-xl border border-wanas-line bg-white p-8 text-center text-wanas-muted">لا توجد تقييمات مطابقة.</p> : (
              <div className="grid gap-3">
                {current.reviews.map((review) => <AdminReviewCard key={review.id} review={review} onModerate={moderate} busy={busy} />)}
              </div>
            )}
            <ReviewPagination page={page} lastPage={current.lastPage} onPageChange={(value) => setFilter('page', value)} disabled={busy} />
          </>
        )}
      </div>
    </AdminLayout>
  )
}

export default AdminReviewsPage
