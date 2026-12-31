import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../../services/axios.js'
import ReportButton from '../reports/ReportButton.jsx'
import ReviewCard from './ReviewCard.jsx'

function ReportableReviewCards({ reviews, showReviewer, ownership }) {
  const { initialized, isAuthenticated, user } = useSelector((state) => state.auth)
  const canReport = initialized && isAuthenticated && user?.id != null && user?.status !== 'Blocked'
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState(null)
  const reviewIds = JSON.stringify(reviews.map((review) => String(review.id)))
  const requestKey = JSON.stringify([user?.id, reviewIds, retry])
  const needsLookup = canReport && !ownership
  const current = result?.key === requestKey ? result : null
  const ready = ownership ? ownership.ready : Boolean(current && !current.error)
  const ownIds = new Set((ownership?.ownIds || current?.ownIds || []).map(String))

  useEffect(() => {
    if (!needsLookup) return
    let isCurrent = true

    async function loadOwnership() {
      try {
        // Public reviews intentionally omit reviewer IDs. Match only against
        // the authenticated user's own review IDs, including other pages.
        const visibleIds = new Set(JSON.parse(reviewIds))
        const matched = new Set()
        let page = 1
        let lastPage = 1
        do {
          const response = await api.get('/my-reviews', { params: { page, per_page: 50 } })
          if (!isCurrent) return
          const paginator = response.data?.data
          if (!Array.isArray(paginator?.data)) throw new Error('Review ownership unavailable')
          for (const review of paginator.data) {
            if (visibleIds.has(String(review.id))) matched.add(String(review.id))
          }
          lastPage = Math.max(1, Number(paginator.last_page) || 1)
          page += 1
        } while (page <= lastPage && matched.size < visibleIds.size)

        if (isCurrent) setResult({ key: requestKey, ownIds: [...matched] })
      } catch {
        if (isCurrent) setResult({ key: requestKey, error: true })
      }
    }

    loadOwnership()
    return () => { isCurrent = false }
  }, [needsLookup, reviewIds, requestKey])

  return (
    <>
      {needsLookup && !current && <p className="text-sm text-wanas-muted" role="status">جاري التحقق من إمكانية الإبلاغ...</p>}
      {needsLookup && current?.error && (
        <div className="rounded-xl bg-[#fff4f1] p-3 text-sm text-[#8f433c]" role="alert">
          تعذّر التحقق من إمكانية الإبلاغ.
          <button className="ms-2 min-h-11 font-bold underline" type="button" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button>
        </div>
      )}
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} showReviewer={showReviewer} reportAction={canReport && ready && !ownIds.has(String(review.id)) ? <ReportButton targetType="review" targetId={review.id} targetLabel="التقييم" /> : null} />
      ))}
    </>
  )
}

export default ReportableReviewCards
