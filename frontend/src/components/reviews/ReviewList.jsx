import { useEffect, useId, useState } from 'react'
import api from '../../services/axios.js'
import ReviewCard from './ReviewCard.jsx'
import ReportableReviewCards from './ReportableReviewCards.jsx'
import ReviewPagination from './ReviewPagination.jsx'
import ReviewStars from './ReviewStars.jsx'
import { formatReviewNumber, formatReviewRating } from './reviewNumbers.js'

function ReviewList({ endpoint, title = 'التقييمات', showReviewer = false, refreshKey = 0, allowReporting = false, reportOwnership, children }) {
  const headingId = useId()
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = JSON.stringify([endpoint, page, refreshKey, retry])
  const current = result?.key === requestKey ? result : null
  const loading = current === null

  useEffect(() => {
    let isCurrent = true

    async function loadReviews() {
      try {
        const response = await api.get(endpoint, { params: { page, per_page: 10 } })
        if (!isCurrent) return

        const paginator = response.data?.data
        const lastPage = Math.max(1, Number(paginator?.last_page) || 1)
        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setResult({
          key: requestKey,
          reviews: Array.isArray(paginator?.data) ? paginator.data : [],
          summary: response.data?.summary || null,
          lastPage,
          error: false,
        })
      } catch {
        if (isCurrent) setResult({ key: requestKey, error: true })
      }
    }

    loadReviews()
    return () => { isCurrent = false }
  }, [endpoint, page, requestKey])

  const average = current?.summary?.averageRating
  const count = current?.summary?.reviewCount ?? 0

  return (
    <section className="min-w-0 rounded-3xl border border-wanas-line bg-white p-4 text-wanas-plum sm:p-8" aria-labelledby={headingId}>
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
        <h2 id={headingId} className="text-2xl font-bold">{title}</h2>
        {!loading && !current.error && (
          <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-wanas-cream px-3 py-3 sm:px-4">
            {average != null ? (
              <>
                <ReviewStars value={average} />
                <span className="font-bold" dir="ltr">{formatReviewRating(average)}</span>
              </>
            ) : <span className="text-sm font-semibold text-wanas-muted">لا يوجد تقييم بعد</span>}
            <span className="text-sm text-wanas-muted">عدد التقييمات: {formatReviewNumber(count)}</span>
          </div>
        )}
      </div>

      {children && <div className="mt-5">{children}</div>}

      {loading && <p className="mt-5 rounded-xl bg-wanas-cream p-4 text-center text-wanas-muted" role="status">جارٍ تحميل التقييمات...</p>}
      {!loading && current.error && (
        <div className="mt-5 rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">
          <p>تعذر تحميل التقييمات. حاول مرة أخرى.</p>
          <button className="mt-2 min-h-11 font-bold underline" type="button" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button>
        </div>
      )}
      {!loading && !current.error && current.reviews.length === 0 && (
        <p className="mt-5 rounded-xl bg-wanas-cream p-4 leading-7 text-wanas-muted">لا توجد تقييمات منشورة بعد.</p>
      )}
      {!loading && !current.error && current.reviews.length > 0 && (
        <div className="mt-5 grid gap-3">
          {allowReporting
            ? <ReportableReviewCards reviews={current.reviews} showReviewer={showReviewer} ownership={reportOwnership} />
            : current.reviews.map((review) => <ReviewCard key={review.id} review={review} showReviewer={showReviewer} />)}
        </div>
      )}
      {!loading && !current.error && <ReviewPagination page={page} lastPage={current.lastPage} onPageChange={setPage} />}
    </section>
  )
}

export default ReviewList
