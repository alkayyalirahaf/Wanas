import { useEffect, useId, useRef, useState } from 'react'
import api from '../../services/axios.js'

const categories = [
  ['harassment', 'مضايقة أو تنمّر'],
  ['inappropriate_content', 'محتوى غير لائق'],
  ['privacy', 'انتهاك الخصوصية'],
  ['safety', 'سلوك غير آمن'],
  ['misleading_information', 'معلومات مضللة'],
  ['spam', 'محتوى مزعج أو إعلانات'],
  ['other', 'سبب آخر'],
]

const number = new Intl.NumberFormat('ar-JO-u-nu-arab')

function requestErrorMessage(error) {
  switch (error.response?.status) {
    case 409: return 'لديك بلاغ مفتوح بالفعل بشأن هذا الهدف. يمكنك تقديم بلاغ جديد بعد معالجة البلاغ الحالي.'
    case 401:
    case 419: return 'انتهت جلسة تسجيل الدخول. سجّل الدخول مجدداً وحاول مرة أخرى.'
    case 403: return 'لا يمكنك تقديم هذا البلاغ. تحقق من صلاحيات حسابك.'
    case 404: return 'لم يعد الهدف متاحاً للإبلاغ.'
    case 422: return 'تعذّر قبول بيانات البلاغ. تحقق من السبب والوصف وحاول مرة أخرى.'
    default: return 'تعذّر إرسال البلاغ. حاول مرة أخرى.'
  }
}

function ReportDialog({ targetType, targetId, targetLabel, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const submittingRef = useRef(false)
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const length = Array.from(description).length

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (submittingRef.current || success) return

    const validation = {}
    if (!categories.some(([value]) => value === category)) validation.category = 'اختر سبب البلاغ.'
    if (length > 1000) validation.description = 'يجب ألا يتجاوز الوصف ' + number.format(1000) + ' حرف.'
    setErrors(validation)
    if (Object.keys(validation).length) return

    submittingRef.current = true
    setLoading(true)
    try {
      await api.post('/reports', { targetType, targetId, category, description: description.trim() || null })
      setSuccess(true)
    } catch (error) {
      const fieldErrors = error.response?.data?.errors || {}
      setErrors({
        ...(fieldErrors.category ? { category: 'اختر سبباً صالحاً للبلاغ.' } : {}),
        ...(fieldErrors.description ? { description: 'تحقق من طول الوصف.' } : {}),
        form: requestErrorMessage(error),
      })
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <dialog ref={dialogRef} dir="rtl" lang="ar" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,30rem)] overflow-y-auto rounded-3xl border border-wanas-line bg-white p-4 text-wanas-plum shadow-2xl backdrop:bg-[#241a28]/55 sm:p-6" aria-labelledby={id + '-title'} aria-describedby={id + '-description'} onCancel={(event) => { event.preventDefault(); if (!submittingRef.current) onClose() }}>
      <h2 id={id + '-title'} className="text-xl font-bold">الإبلاغ عن {targetLabel}</h2>
      <p id={id + '-description'} className="mt-2 leading-7 text-wanas-muted">سيتم إرسال البلاغ إلى إدارة ونس لمراجعته.</p>
      {success ? (
        <>
          <p className="mt-4 rounded-xl bg-[#eef3ed] p-4 leading-7 text-[#49654f]" role="status">تم إرسال البلاغ بنجاح. ستقوم الإدارة بمراجعته.</p>
          <button className="mt-5 min-h-11 w-full rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep sm:w-auto" type="button" onClick={onClose}>إغلاق</button>
        </>
      ) : (
        <form className="mt-5 grid min-w-0 gap-4" onSubmit={submit} noValidate>
          <label className="grid gap-2 text-sm font-semibold text-wanas-plum" htmlFor={id + '-category'}>
            سبب البلاغ (مطلوب)
            <select id={id + '-category'} className="min-h-11 w-full min-w-0 rounded-xl border border-wanas-line bg-white px-3 py-2 font-normal text-wanas-ink" value={category} onChange={(event) => setCategory(event.target.value)} required disabled={loading} aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? id + '-category-error' : undefined}>
              <option value="">اختر السبب</option>
              {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {errors.category && <p id={id + '-category-error'} className="text-sm text-[#8f433c]" role="alert">{errors.category}</p>}
          <label className="grid min-w-0 gap-2 text-sm font-semibold text-wanas-plum" htmlFor={id + '-details'}>
            الوصف (اختياري)
            <textarea id={id + '-details'} className="min-h-24 w-full resize-y rounded-xl border border-wanas-line bg-white px-3 py-3 font-normal leading-7 text-wanas-ink" value={description} onChange={(event) => setDescription(event.target.value)} disabled={loading} aria-invalid={Boolean(errors.description)} aria-describedby={id + '-length' + (errors.description ? ' ' + id + '-details-error' : '')} />
          </label>
          <p id={id + '-length'} className={`text-sm ${length > 1000 ? 'font-semibold text-[#8f433c]' : 'text-wanas-muted'}`}><span dir="ltr">{number.format(length)} / {number.format(1000)}</span> حرف</p>
          {errors.description && <p id={id + '-details-error'} className="text-sm text-[#8f433c]" role="alert">{errors.description}</p>}
          {errors.form && <p className="rounded-xl bg-[#fff4f1] p-3 leading-7 text-[#8f433c]" role="alert">{errors.form}</p>}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button className="min-h-11 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:opacity-60" type="submit" disabled={loading}>{loading ? 'جاري إرسال البلاغ...' : 'إرسال البلاغ'}</button>
            <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-5 py-3 font-semibold disabled:opacity-60" type="button" disabled={loading} onClick={onClose}>إلغاء</button>
          </div>
        </form>
      )}
    </dialog>
  )
}

export default ReportDialog
