import ReviewStars from './ReviewStars.jsx'
import { formatReviewRating } from './reviewNumbers.js'

function formatReviewDate(value) {
  if (!value) return 'التاريخ غير متاح'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'التاريخ غير متاح'

  return new Intl.DateTimeFormat('ar-JO-u-nu-arab', {
    dateStyle: 'long',
    timeZone: 'Asia/Amman',
  }).format(date)
}

function ReviewCard({ review, showReviewer = false, reportAction = null }) {
  const reviewer = showReviewer ? review.reviewer : null
  const name = reviewer?.name || 'حساب محذوف'
  const image = reviewer?.profileImageUrl

  return (
    <article className="min-w-0 rounded-2xl border border-wanas-line bg-[#fffefc] p-4 sm:p-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
        {showReviewer && (
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-wanas-beige font-bold text-wanas-plum" aria-hidden="true">
              {name.charAt(0)}
              {image && <img className="absolute inset-0 size-full object-cover" src={image} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} />}
            </span>
            <p className="min-w-0 max-w-full break-words font-bold text-wanas-plum">{name}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <ReviewStars value={review.rating} />
          <span className="text-sm font-bold text-wanas-plum" dir="ltr">{formatReviewRating(review.rating)}</span>
        </div>
      </div>
      {review.comment ? <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-wanas-muted">{review.comment}</p> : <p className="mt-3 text-sm text-wanas-muted">بدون تعليق</p>}
      <p className="mt-3 text-sm text-wanas-muted">
        <time dateTime={review.created_at || undefined}>{formatReviewDate(review.created_at)}</time>
      </p>
      {reportAction && <div className="mt-2 flex flex-wrap justify-end">{reportAction}</div>}
    </article>
  )
}

export default ReviewCard
