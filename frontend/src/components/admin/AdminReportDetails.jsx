import { useId, useState } from 'react'
import ReviewCard from '../reviews/ReviewCard.jsx'
import { formatReviewNumber } from '../reviews/reviewNumbers.js'

const reviewTypes = { specialist: 'أخصائي', group: 'مجموعة' }
const reviewStates = { visible: 'ظاهر', hidden: 'مخفي من الإدارة', deleted: 'محذوف من صاحبه' }
const statuses = [['Open', 'إعادة الفتح'], ['Resolved', 'تمت المعالجة'], ['Dismissed', 'رفض البلاغ']]

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('ar-JO-u-nu-arab', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman' }).format(date)
}

function AdminReportDetails({ report, busy = false, feedback, onChangeStatus }) {
  const id = useId()
  const [note, setNote] = useState(report.resolutionNote || '')
  const length = Array.from(note).length
  const target = report.target_details

  return (
    <div dir="rtl" lang="ar" className="mt-5 min-w-0 space-y-4">
      {report.targetType === 'review' && (
        <section className="min-w-0 space-y-3 rounded-xl border border-wanas-line bg-wanas-cream p-3 sm:p-4" aria-labelledby={id + '-review'}>
          <h3 id={id + '-review'} className="font-bold text-wanas-plum">تفاصيل التقييم المبلّغ عنه</h3>
          {target?.status && target.rating != null ? (
            <>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-white p-3"><dt className="text-wanas-muted">نوع الجهة المقيّمة</dt><dd className="mt-1 font-semibold">{reviewTypes[target.reviewable_type] || 'غير محدد'}</dd></div>
                <div className="rounded-lg bg-white p-3"><dt className="text-wanas-muted">حالة التقييم</dt><dd className="mt-1 font-semibold">{reviewStates[target.status] || 'غير محددة'}{target.status === 'deleted' && target.isHidden ? '، مخفي من الإدارة أيضاً' : ''}</dd></div>
                {target.moderatedAt && <div className="rounded-lg bg-white p-3 sm:col-span-2"><dt className="text-wanas-muted">آخر إجراء إشرافي</dt><dd className="mt-1 font-semibold">{formatDate(target.moderatedAt)}</dd></div>}
              </dl>
              <ReviewCard review={target} showReviewer={false} />
            </>
          ) : <p className="rounded-lg bg-white p-3 text-sm text-wanas-muted">التقييم غير متاح أو تم حذفه نهائياً.</p>}
        </section>
      )}

      <section className="min-w-0 rounded-xl border border-wanas-line bg-white p-3 sm:p-4" aria-labelledby={id + '-resolution'}>
        <h3 id={id + '-resolution'} className="font-bold text-wanas-plum">معالجة البلاغ</h3>
        {report.resolvedAt && <p className="mt-2 text-sm text-wanas-muted">تاريخ المعالجة: {formatDate(report.resolvedAt)}</p>}
        <label htmlFor={id + '-note'} className="mt-3 grid min-w-0 gap-2 text-sm font-semibold text-wanas-plum">
          ملاحظات المعالجة (اختياري)
          <textarea id={id + '-note'} className="min-h-24 w-full resize-y rounded-xl border border-wanas-line bg-white px-3 py-3 font-normal leading-7 text-wanas-ink" value={note} onChange={(event) => setNote(event.target.value)} disabled={busy} aria-invalid={length > 1000} aria-describedby={id + '-length'} />
        </label>
        <p id={id + '-length'} className={`mt-1 text-sm ${length > 1000 ? 'font-semibold text-[#8f433c]' : 'text-wanas-muted'}`}><span dir="ltr">{formatReviewNumber(length)} / {formatReviewNumber(1000)}</span> حرف</p>
        {length > 1000 && <p className="mt-2 text-sm text-[#8f433c]" role="alert">تجاوزت الملاحظات الحد الأقصى المسموح.</p>}
        <p className="mt-3 text-sm leading-6 text-wanas-muted">تغيير حالة البلاغ لا يخفي التقييم ولا يحذف المحتوى ولا يحظر أي مستخدم.</p>
        {feedback && <p className={`mt-3 rounded-lg p-3 text-sm leading-6 ${feedback.error ? 'bg-[#fff4f1] text-[#8f433c]' : 'bg-[#eef3ed] text-[#49654f]'}`} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
        {busy && <p className="mt-2 text-sm text-wanas-muted" role="status">جاري حفظ المعالجة...</p>}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {statuses.map(([status, label]) => (
            <button key={status} className={`min-h-11 rounded-lg px-3 py-2 text-sm font-bold disabled:opacity-50 ${status === 'Open' ? 'border border-wanas-line bg-white text-wanas-plum' : 'bg-wanas-plum text-white hover:bg-wanas-plum-deep'}`} type="button" disabled={busy || (status !== 'Open' && length > 1000) || (status === 'Open' && report.status === 'Open')} onClick={() => onChangeStatus(status, note)}>{label}</button>
          ))}
        </div>
      </section>
    </div>
  )
}

export default AdminReportDetails
