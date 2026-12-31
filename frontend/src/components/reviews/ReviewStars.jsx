import { useId } from 'react'
import { formatReviewNumber } from './reviewNumbers.js'

function ReviewStars({ value, onChange, disabled = false, describedBy }) {
  const name = useId()
  const numericValue = Number(value)
  const rating = Number.isFinite(numericValue) ? Math.max(0, Math.min(5, numericValue)) : 0

  if (typeof onChange === 'function') {
    return (
      <div className="grid w-full max-w-[16rem] grid-cols-5 gap-1" role="radiogroup" aria-label="اختر التقييم من خمس نجوم" aria-describedby={describedBy} dir="ltr">
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className={`min-w-0 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
            <input
              className="peer sr-only"
              type="radio"
              name={name}
              value={star}
              checked={rating === star}
              disabled={disabled}
              onChange={() => onChange(star)}
              aria-label={`${formatReviewNumber(star)} من ${formatReviewNumber(5)} نجوم`}
            />
            <span aria-hidden="true" className={`inline-flex min-h-11 w-full items-center justify-center rounded-lg text-2xl transition sm:text-3xl peer-focus-visible:outline-2 peer-focus-visible:outline-wanas-plum ${star <= rating ? 'text-wanas-coral' : 'text-wanas-lavender'} ${disabled ? 'opacity-60' : 'hover:bg-wanas-cream'}`}>
              ★
            </span>
          </label>
        ))}
      </div>
    )
  }

  return (
    <span className="relative inline-block shrink-0 whitespace-nowrap leading-none text-xl" dir="ltr" role="img" aria-label={`التقييم ${formatReviewNumber(rating)} من ${formatReviewNumber(5)} نجوم`}>
      <span className="text-wanas-lavender" aria-hidden="true">★★★★★</span>
      <span className="absolute inset-y-0 left-0 overflow-hidden text-wanas-coral" style={{ width: `${rating / 5 * 100}%` }} aria-hidden="true">★★★★★</span>
    </span>
  )
}

export default ReviewStars
