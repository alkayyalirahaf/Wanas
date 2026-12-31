import { useEffect, useState } from 'react'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import ReviewList from '../../components/reviews/ReviewList.jsx'
import ReviewPagination from '../../components/reviews/ReviewPagination.jsx'
import api from '../../services/axios.js'

function FacilitatorReviewsPage() {
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [selection, setSelection] = useState('')
  const [result, setResult] = useState(null)
  const requestKey = JSON.stringify([page, retry])
  const current = result?.key === requestKey ? result : null
  const groups = current?.groups || []
  const selectedGroup = groups.find((group) => String(group.id) === selection) || groups[0]

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      try {
        const response = await api.get('/facilitator/groups', { params: { page } })
        if (!isCurrent) return
        const data = response.data
        const lastPage = Math.max(1, Number(data?.last_page) || 1)
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setResult({
          key: requestKey,
          groups: Array.isArray(data?.data) ? data.data.map(({ id, title }) => ({ id, title })) : [],
          lastPage,
          error: false,
        })
      } catch {
        if (isCurrent) setResult({ key: requestKey, error: true })
      }
    }

    loadGroups()
    return () => { isCurrent = false }
  }, [page, requestKey])

  return (
    <FacilitatorLayout>
      <header className="mb-5">
        <p className="font-semibold text-wanas-coral">مساحة الميسّر</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">تقييمات المجموعات</h1>
        <p className="mt-2 leading-7 text-wanas-muted">اختر إحدى مجموعاتك للاطّلاع على التقييمات الواردة إليها.</p>
      </header>

      <section className="mb-5 min-w-0 rounded-2xl border border-wanas-line bg-white p-4 sm:p-5">
        {!current && <p className="rounded-xl bg-wanas-cream p-5 text-center text-wanas-muted" role="status">جاري تحميل مجموعاتك...</p>}
        {current?.error && (
          <div className="rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">
            <p>تعذّر تحميل مجموعاتك.</p>
            <button className="mt-2 min-h-11 font-bold underline" type="button" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {current && !current.error && groups.length === 0 && <p className="rounded-xl bg-wanas-cream p-5 text-center text-wanas-muted">لا توجد مجموعات مملوكة لك بعد.</p>}
        {selectedGroup && (
          <>
            <label className="block min-w-0 text-sm font-bold text-wanas-plum">
              اختر المجموعة
              <select className="mt-2 block min-h-11 w-full min-w-0 rounded-xl border border-wanas-line bg-white px-3 py-2 text-wanas-ink" value={String(selectedGroup.id)} onChange={(event) => setSelection(event.target.value)}>
                {groups.map((group) => <option key={group.id} value={String(group.id)}>{group.title}</option>)}
              </select>
            </label>
            <ReviewPagination page={page} lastPage={current.lastPage} label="صفحات مجموعاتك" onPageChange={(value) => { setSelection(''); setPage(value) }} />
          </>
        )}
      </section>

      {selectedGroup && <ReviewList key={selectedGroup.id} endpoint={`/facilitator/groups/${selectedGroup.id}/reviews`} allowReporting title="التقييمات الواردة للمجموعة" showReviewer />}
    </FacilitatorLayout>
  )
}

export default FacilitatorReviewsPage
