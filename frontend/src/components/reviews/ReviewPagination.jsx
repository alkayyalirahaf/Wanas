import { formatReviewNumber } from './reviewNumbers.js'

function ReviewPagination({ page, lastPage, onPageChange, label = 'صفحات التقييمات', disabled = false }) {
  if (lastPage <= 1) return null

  return (
    <nav className="mt-5 flex flex-wrap items-center justify-center gap-3" aria-label={label}>
      <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold text-wanas-plum disabled:opacity-50" type="button" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1}>السابق</button>
      <span className="text-sm text-wanas-muted">صفحة {formatReviewNumber(page)} من {formatReviewNumber(lastPage)}</span>
      <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold text-wanas-plum disabled:opacity-50" type="button" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= lastPage}>التالي</button>
    </nav>
  )
}

export default ReviewPagination
