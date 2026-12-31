import ReviewCard from './ReviewCard.jsx'
import { formatReviewNumber } from './reviewNumbers.js'

const statuses = {
  visible: { label: 'ظاهر', classes: 'bg-[#eef3ed] text-[#49654f]' },
  hidden: { label: 'مخفي', classes: 'bg-[#fff4f1] text-[#8f433c]' },
  deleted: { label: 'محذوف من صاحبه', classes: 'bg-wanas-beige text-wanas-plum' },
}
const targetLabels = { specialist: 'أخصائي', group: 'مجموعة' }

function AdminReviewCard({ review, busy = false, onModerate }) {
  const status = review.deleted_at ? 'deleted' : review.isHidden ? 'hidden' : 'visible'
  const action = status === 'hidden' ? 'restore' : 'hide'

  return (
    <div className="min-w-0 rounded-2xl border border-wanas-line bg-white p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-wanas-plum">
          <span>تقييم رقم {formatReviewNumber(review.id)}</span>
          <span className="rounded-full bg-wanas-cream px-3 py-1">{targetLabels[review.reviewable_type] || 'غير محدد'}</span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${statuses[status].classes}`}>{statuses[status].label}</span>
        </div>
        {status !== 'deleted' && (
          <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:opacity-50" type="button" disabled={busy} onClick={() => onModerate(review, action)}>
            {action === 'hide' ? 'إخفاء التقييم' : 'استعادة ظهور التقييم'}
          </button>
        )}
      </div>
      <ReviewCard review={review} showReviewer={false} />
      {review.moderationReason && (
        <div className="mt-3 rounded-xl bg-wanas-cream p-3 text-sm text-wanas-muted">
          <p className="font-bold text-wanas-plum">سبب الإشراف</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{review.moderationReason}</p>
        </div>
      )}
    </div>
  )
}

export default AdminReviewCard
