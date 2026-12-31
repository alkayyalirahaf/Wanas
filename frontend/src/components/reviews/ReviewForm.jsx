import { useId, useState } from 'react'
import ReviewStars from './ReviewStars.jsx'
import { formatReviewNumber } from './reviewNumbers.js'

function ReviewForm({ review = null, onSubmit, onCancel }) {
  const id = useId()
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [comment, setComment] = useState(review?.comment || '')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const length = Array.from(comment).length
  const editing = review !== null

  async function submit(event) {
    event.preventDefault()
    if (submitting) return

    const validation = {}
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) validation.rating = 'اختر تقييماً من نجمة واحدة إلى خمس نجوم.'
    if (length > 1000) validation.comment = `يجب ألا يزيد التعليق عن ${formatReviewNumber(1000)} حرف.`
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSubmitting(true)
    try {
      await onSubmit({ rating, comment: comment.trim() || null })
    } catch (error) {
      const response = error.response
      const fieldErrors = response?.data?.errors || {}
      setErrors({
        ...(fieldErrors.rating ? { rating: `اختر تقييماً صحيحاً من ${formatReviewNumber(1)} إلى ${formatReviewNumber(5)}.` } : {}),
        ...(fieldErrors.comment ? { comment: `يجب ألا يزيد التعليق عن ${formatReviewNumber(1000)} حرف.` } : {}),
        form: response?.status === 403 || response?.status === 409 || response?.status === 404
          ? 'لم يعد هذا الإجراء متاحاً. حدّث الصفحة وتحقق من حالة تقييمك.'
          : 'تعذر حفظ التقييم. حاول مرة أخرى.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="min-w-0 grid gap-4 rounded-2xl border border-wanas-line bg-wanas-cream p-3 sm:p-5" onSubmit={submit} noValidate>
      <h3 className="text-lg font-bold text-wanas-plum">{editing ? 'تعديل تقييمك' : 'أضف تقييمك'}</h3>
      <fieldset className="min-w-0">
        <legend className="font-semibold text-wanas-plum">التقييم (مطلوب)</legend>
        <ReviewStars value={rating} onChange={setRating} disabled={submitting} describedBy={errors.rating ? `${id}-rating-error` : undefined} />
        {errors.rating && <p id={`${id}-rating-error`} className="text-sm text-[#8f433c]" role="alert">{errors.rating}</p>}
      </fieldset>
      <label className="grid gap-2 font-semibold text-wanas-plum" htmlFor={`${id}-comment`}>
        التعليق (اختياري)
        <textarea
          id={`${id}-comment`}
          className="min-h-24 w-full resize-y rounded-xl border border-wanas-line bg-white px-3 py-3 font-normal leading-7 text-wanas-ink sm:px-4"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          disabled={submitting}
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={`${id}-comment-length${errors.comment ? ` ${id}-comment-error` : ''}`}
        />
      </label>
      <p id={`${id}-comment-length`} className={`text-sm ${length > 1000 ? 'text-[#8f433c] font-semibold' : 'text-wanas-muted'}`}><span dir="ltr">{formatReviewNumber(length)} / {formatReviewNumber(1000)}</span> حرف</p>
      {errors.comment && <p id={`${id}-comment-error`} className="text-sm text-[#8f433c]" role="alert">{errors.comment}</p>}
      {errors.form && <p className="rounded-xl bg-[#fff4f1] p-3 text-sm text-[#8f433c]" role="alert">{errors.form}</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button className="min-h-11 rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep disabled:opacity-60" type="submit" disabled={submitting}>{submitting ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديل' : 'نشر التقييم'}</button>
        <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-5 py-3 font-semibold disabled:opacity-60" type="button" onClick={onCancel} disabled={submitting}>إلغاء</button>
      </div>
    </form>
  )
}

export default ReviewForm
