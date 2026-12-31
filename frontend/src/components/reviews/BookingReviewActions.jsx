import { useState } from 'react'
import api from '../../services/axios.js'
import ReviewCard from './ReviewCard.jsx'
import ReviewForm from './ReviewForm.jsx'

function BookingReviewActions({ booking, ownReview, reviewsLoading, reviewsError, onRefresh, onSuccess }) {
  const eligibility = booking.reviewEligibility
  const [formMode, setFormMode] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState('')

  // Never infer eligibility from booking status or payment on the client.
  const canReview = eligibility?.canReview === true
  const hasReviewed = eligibility?.hasReviewed === true

  if (!canReview && !hasReviewed) return null

  function openForm(mode) {
    setActionError('')
    setConfirmDelete(false)
    setFormMode(mode)
  }

  async function saveReview(values) {
    if (formMode === 'edit' && hasReviewed && ownReview) {
      await api.patch(`/reviews/${ownReview.id}`, values)
      onSuccess('تم تعديل تقييم الأخصائي بنجاح.')
    } else if (formMode === 'create' && canReview && !hasReviewed) {
      await api.post(`/bookings/${booking.id}/review`, values)
      onSuccess('تم نشر تقييم الأخصائي بنجاح.')
    } else {
      throw new Error('Review action unavailable')
    }

    setFormMode(null)
  }

  async function deleteReview() {
    if (!ownReview || !hasReviewed || deleting) return
    setDeleting(true)
    setActionError('')
    try {
      await api.delete(`/reviews/${ownReview.id}`)
      setConfirmDelete(false)
      setFormMode(null)
      onSuccess('تم حذف تقييم الأخصائي بنجاح.')
    } catch {
      setActionError('تعذر حذف التقييم. حاول مرة أخرى.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="mt-5 min-w-0 space-y-3 border-t border-wanas-line pt-5" aria-label="تقييم الأخصائي">
      {hasReviewed && reviewsLoading && (
        <p className="rounded-xl bg-wanas-cream p-3 text-sm text-wanas-muted" role="status">جارٍ تحميل تقييمك...</p>
      )}
      {hasReviewed && !reviewsLoading && (reviewsError || !ownReview) && (
        <div className="rounded-xl bg-[#fff4f1] p-4 text-sm text-[#8f433c]" role="alert">
          <p>تعذر تحميل تقييمك الحالي.</p>
          <button className="mt-2 min-h-11 font-bold underline" type="button" onClick={onRefresh}>إعادة المحاولة</button>
        </div>
      )}
      {hasReviewed && !reviewsLoading && !reviewsError && ownReview && (
        <div className="min-w-0 space-y-3 rounded-2xl border border-wanas-line bg-wanas-cream p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-wanas-plum">تقييمك للأخصائي</h3>
            {ownReview.isHidden && <span className="rounded-full bg-[#fff4f1] px-3 py-1 text-sm font-semibold text-[#8f433c]">مخفي من الإدارة</span>}
          </div>
          <ReviewCard review={ownReview} />
          {formMode === 'edit' ? (
            <ReviewForm key={ownReview.id} review={ownReview} onSubmit={saveReview} onCancel={() => setFormMode(null)} />
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold text-wanas-plum disabled:opacity-60" type="button" onClick={() => openForm('edit')} disabled={deleting}>تعديل التقييم</button>
              <button className="min-h-11 rounded-xl border border-[#e6b9b2] bg-white px-4 py-2 font-semibold text-[#8f433c] disabled:opacity-60" type="button" onClick={() => { setConfirmDelete(true); setActionError('') }} disabled={deleting}>حذف التقييم</button>
            </div>
          )}
          {confirmDelete && (
            <div className="rounded-xl border border-[#e6b9b2] bg-white p-4">
              <p className="font-semibold">هل أنت متأكد من حذف تقييمك؟</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button className="min-h-11 rounded-xl bg-[#8f433c] px-4 py-2 font-semibold text-white disabled:opacity-60" type="button" onClick={deleteReview} disabled={deleting}>{deleting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}</button>
                <button className="min-h-11 rounded-xl border border-wanas-line px-4 py-2 font-semibold disabled:opacity-60" type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>إلغاء</button>
              </div>
            </div>
          )}
          {actionError && <p className="rounded-xl bg-[#fff4f1] p-3 text-sm text-[#8f433c]" role="alert">{actionError}</p>}
        </div>
      )}
      {canReview && !hasReviewed && (
        formMode === 'create'
          ? <ReviewForm onSubmit={saveReview} onCancel={() => setFormMode(null)} />
          : <button className="min-h-11 w-full rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep sm:w-auto" type="button" onClick={() => openForm('create')}>أضف تقييمك</button>
      )}
    </section>
  )
}

export default BookingReviewActions
