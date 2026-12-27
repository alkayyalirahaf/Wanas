import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import api from '../services/axios.js'

function FacilitatorApplicationPage() {
  const user = useSelector((state) => state.auth.user)
  const [application, setApplication] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [proposedTopic, setProposedTopic] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadApplication() {
      setLoading(true)
      setLoadError('')

      try {
        const response = await api.get('/my-facilitator-application')
        if (isCurrent) setApplication(response.data?.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setApplication(null)
        } else {
          setLoadError(requestError.response?.data?.message || 'تعذر تحميل حالة طلبك حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadApplication()

    return () => {
      isCurrent = false
    }
  }, [retryCount])

  function validateForm() {
    const nextErrors = {}

    if (!proposedTopic.trim()) {
      nextErrors.proposedTopic = 'يرجى إدخال الموضوع المقترح.'
    } else if (proposedTopic.trim().length > 200) {
      nextErrors.proposedTopic = 'يجب ألا يتجاوز الموضوع ٢٠٠ حرف.'
    }

    if (!reason.trim()) {
      nextErrors.reason = 'يرجى كتابة سبب رغبتك في التيسير.'
    } else if (reason.trim().length < 5) {
      nextErrors.reason = 'يجب ألا يقل السبب عن ٥ أحرف.'
    } else if (reason.trim().length > 1000) {
      nextErrors.reason = 'يجب ألا يتجاوز السبب ١٠٠٠ حرف.'
    }

    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (submitting || user?.role !== 'member' || !validateForm()) return

    setSubmitting(true)
    setFormError('')

    try {
      const response = await api.post('/facilitator-applications', {
        proposedTopic: proposedTopic.trim(),
        reason: reason.trim(),
      })
      setApplication(response.data?.data || null)
      setProposedTopic('')
      setReason('')
      setFieldErrors({})
    } catch (requestError) {
      const errors = requestError.response?.data?.errors || {}
      const nextErrors = {}

      if (errors.proposedTopic?.length) nextErrors.proposedTopic = 'يرجى مراجعة الموضوع المقترح.'
      if (errors.reason?.length) nextErrors.reason = 'يرجى مراجعة سبب التقديم.'

      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors)
      } else if (requestError.response?.status === 409) {
        setFormError('لديك طلب قيد المراجعة أو تمت الموافقة على طلب سابق.')
      } else if (requestError.response?.status === 403) {
        setFormError('التقديم متاح لحسابات الأعضاء فقط.')
      } else {
        setFormError(requestError.response?.data?.message || 'تعذر إرسال الطلب حالياً. حاول مرة أخرى.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!loading && !loadError && user?.role === 'facilitator' && application?.status !== 'Approved') {
    return <Navigate to="/facilitator/dashboard" replace />
  }

  const canSubmit = user?.role === 'member' && (!application || application.status === 'Rejected')

  return (
    <PublicLayout>
      <main className="min-h-[60vh] bg-wanas-cream px-4 py-10 text-wanas-plum sm:px-6 sm:py-14" dir="rtl" lang="ar">
        <div className="mx-auto max-w-5xl">
          <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to={user?.role === 'facilitator' ? '/facilitator/dashboard' : '/member/dashboard'}>
            ← العودة إلى حسابي
          </Link>
          <header className="mt-7 max-w-3xl">
            <p className="font-bold text-wanas-coral">مجتمع يساندك</p>
            <h1 className="mt-2 text-3xl leading-tight font-bold sm:text-4xl">التقديم لتصبح ميسّراً في ونس</h1>
            <p className="mt-4 text-base leading-8 text-wanas-muted sm:text-lg">
              الميسّر يساعد على بناء مساحة آمنة للحوار والدعم بين الأقران. أخبرنا بالموضوع الذي ترغب في تيسيره ولماذا تود المشاركة في دعم المجتمع.
            </p>
          </header>

          <section className="mt-8 rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:mt-10 sm:p-8">
            {loading && <p className="rounded-xl bg-wanas-cream p-6 text-center text-wanas-muted" role="status">جارٍ تحميل حالة طلبك…</p>}
            {!loading && loadError && (
              <div className="rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
                <p>{loadError}</p>
                <button className="mt-4 rounded-lg border border-[#B86D62] px-4 py-2 font-bold" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
              </div>
            )}

            {!loading && !loadError && application && (
              <div className={`rounded-2xl border p-5 sm:p-7 ${application.status === 'Pending' ? 'border-wanas-line bg-[#FFF9F0]' : application.status === 'Approved' ? 'border-[#BFD5C1] bg-[#F1F7F0]' : 'border-[#E6B9B2] bg-[#FFF4F1]'}`}>
                <p className="text-sm font-bold">الحالة: {application.status === 'Pending' ? 'قيد الانتظار' : application.status === 'Approved' ? 'تمت الموافقة' : 'مرفوض'}</p>
                <h2 className="mt-2 text-2xl font-bold">{application.status === 'Pending' ? 'طلبك قيد المراجعة' : application.status === 'Approved' ? 'تمت الموافقة على طلبك' : 'تم رفض الطلب السابق'}</h2>
                <p className="mt-3 leading-8 text-wanas-muted">
                  {application.status === 'Pending'
                    ? 'يراجع فريق ونس طلبك حالياً. سنحدّث هذه الصفحة عند تغير الحالة، ولا يمكنك إرسال طلب آخر ما دام هذا الطلب قيد المراجعة.'
                    : application.status === 'Approved'
                      ? 'تمت الموافقة على طلبك. يمكنك الآن استخدام ميزات الميسّرين المتاحة لحسابك.'
                      : 'يمكنك مراجعة سبب الرفض وإرسال طلب جديد.'}
                </p>
                <dl className="mt-6 grid gap-4 border-t border-wanas-line pt-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm font-semibold text-wanas-muted">الموضوع المقترح</dt>
                    <dd className="mt-1 font-bold">{application.proposedTopic}</dd>
                  </div>
                  {application.reason && (
                    <div className="sm:col-span-2">
                      <dt className="text-sm font-semibold text-wanas-muted">{application.status === 'Rejected' ? 'سبب الرفض أو التقديم' : 'سبب التقديم'}</dt>
                      <dd className="mt-1 whitespace-pre-line leading-7">{application.reason}</dd>
                    </div>
                  )}
                  {application.created_at && <div><dt className="text-sm font-semibold text-wanas-muted">تاريخ التقديم</dt><dd className="mt-1">{new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium' }).format(new Date(application.created_at))}</dd></div>}
                </dl>
              </div>
            )}

            {!loading && !loadError && canSubmit && (
              <div className={application ? 'mt-8 border-t border-wanas-line pt-7' : ''}>
                <h2 className="text-2xl font-bold">{application ? 'إرسال طلب جديد' : 'نموذج التقديم'}</h2>
                <p className="mt-2 leading-7 text-wanas-muted">جميع الحقول مطلوبة. سيبقى طلبك قيد المراجعة حتى يبتّ فيه فريق ونس.</p>
                <form className="mt-6 space-y-5" noValidate onSubmit={submitApplication}>
                  <label className="block">
                    <span className="mb-2 block font-bold">الموضوع المقترح</span>
                    <input className="w-full rounded-xl border border-wanas-line bg-white px-4 py-3 outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-wanas-lavender/20" type="text" name="proposedTopic" required maxLength={200} value={proposedTopic} onChange={(inputEvent) => { setProposedTopic(inputEvent.target.value); setFieldErrors((current) => ({ ...current, proposedTopic: '' })) }} aria-invalid={Boolean(fieldErrors.proposedTopic)} />
                    <span className="mt-1 block text-sm text-wanas-muted">حتى ٢٠٠ حرف.</span>
                    {fieldErrors.proposedTopic && <span className="mt-1 block text-sm text-[#A33E35]" role="alert">{fieldErrors.proposedTopic}</span>}
                  </label>
                  <label className="block">
                    <span className="mb-2 block font-bold">لماذا ترغب في أن تصبح ميسّراً؟</span>
                    <textarea className="min-h-36 w-full resize-y rounded-xl border border-wanas-line bg-white px-4 py-3 leading-7 outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-wanas-lavender/20" name="reason" required maxLength={1000} value={reason} onChange={(inputEvent) => { setReason(inputEvent.target.value); setFieldErrors((current) => ({ ...current, reason: '' })) }} aria-invalid={Boolean(fieldErrors.reason)} />
                    <span className="mt-1 block text-sm text-wanas-muted">من ٥ إلى ١٠٠٠ حرف.</span>
                    {fieldErrors.reason && <span className="mt-1 block text-sm text-[#A33E35]" role="alert">{fieldErrors.reason}</span>}
                  </label>
                  {formError && <p className="rounded-xl bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{formError}</p>}
                  <button className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={submitting}>
                    {submitting ? 'جارٍ إرسال الطلب…' : 'إرسال الطلب'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>
    </PublicLayout>
  )
}

export default FacilitatorApplicationPage
