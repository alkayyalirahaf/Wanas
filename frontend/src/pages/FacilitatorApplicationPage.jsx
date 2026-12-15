import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

function getValidationMessages(errors = {}) {
  const messages = {}

  Object.entries(errors).forEach(([field, fieldMessages]) => {
    const message = fieldMessages[0]?.toLowerCase() || ''

    if (field === 'proposedTopic') {
      if (message.includes('required')) messages.proposedTopic = 'يرجى إدخال الموضوع المقترح.'
      else if (message.includes('maximum') || message.includes('greater than')) messages.proposedTopic = 'يجب ألا يتجاوز الموضوع ٢٠٠ حرف.'
      else messages.proposedTopic = 'يرجى إدخال موضوع صحيح.'
    }

    if (field === 'reason') {
      if (message.includes('required')) messages.reason = 'يرجى كتابة سبب رغبتك في التيسير.'
      else if (message.includes('minimum') || message.includes('at least')) messages.reason = 'يجب ألا يقل السبب عن ٥ أحرف.'
      else if (message.includes('maximum') || message.includes('greater than')) messages.reason = 'يجب ألا يتجاوز السبب ١٠٠٠ حرف.'
      else messages.reason = 'يرجى مراجعة سبب التقديم.'
    }
  })

  return messages
}

function ApplicationStatus({ application }) {
  const isPending = application.status === 'Pending'
  const isApproved = application.status === 'Approved'
  const title = isPending ? 'طلبك قيد المراجعة' : isApproved ? 'تمت الموافقة على طلبك' : 'تم رفض الطلب السابق'
  const panelColor = isPending
    ? 'border-[#E9DCCB] bg-[#FFF9F0] text-[#49324F]'
    : isApproved
      ? 'border-[#BFD5C1] bg-[#F1F7F0] text-[#36583D]'
      : 'border-[#E6B9B2] bg-[#FFF4F1] text-[#8F433C]'

  return (
    <section className={`rounded-2xl border p-5 sm:p-7 ${panelColor}`} aria-live="polite">
      <span className="text-sm font-bold">{isPending ? 'الحالة: قيد الانتظار' : isApproved ? 'الحالة: تمت الموافقة' : 'الحالة: مرفوض'}</span>
      <h2 className="mt-2 text-2xl font-bold">{title}</h2>
      <p className="mt-3 leading-8">
        {isPending
          ? 'يراجع فريق ونس طلبك حالياً. سنحدّث هذه الصفحة عند تغير الحالة، ولا يمكنك إرسال طلب آخر ما دام هذا الطلب قيد المراجعة.'
          : isApproved
            ? 'تمت ترقية دور حسابك إلى ميسّر. يمكنك الآن استخدام ميزات الميسّرين المتاحة لحسابك.'
            : 'يمكنك تعديل طلبك وإرساله مرة أخرى بعد مراجعة الملاحظات.'}
      </p>
      <dl className="mt-6 grid gap-4 border-t border-current/15 pt-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold opacity-75">الموضوع المقترح</dt>
          <dd className="mt-1 font-bold">{application.proposedTopic}</dd>
        </div>
        {application.reason && (
          <div className="sm:col-span-2">
            <dt className="text-sm font-semibold opacity-75">{application.status === 'Rejected' ? 'سبب الرفض' : 'سبب التقديم'}</dt>
            <dd className="mt-1 whitespace-pre-line leading-7">{application.reason}</dd>
          </div>
        )}
        {application.created_at && (
          <div>
            <dt className="text-sm font-semibold opacity-75">تاريخ التقديم</dt>
            <dd className="mt-1">{new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium' }).format(new Date(application.created_at))}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}

export default function FacilitatorApplicationPage() {
  const { user } = useAuth()
  const [application, setApplication] = useState(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [statusError, setStatusError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [proposedTopic, setProposedTopic] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadApplication() {
      setStatusLoading(true)
      setStatusError('')

      try {
        const response = await axiosInstance.get('/my-facilitator-application')
        if (!isCurrent) return
        if (!response.data?.data) {
          setStatusError('تعذر قراءة حالة الطلب. يرجى المحاولة مرة أخرى.')
          return
        }
        setApplication(response.data.data)
      } catch (error) {
        if (!isCurrent) return
        if (error.response?.status === 404) {
          setApplication(null)
        } else {
          setStatusError(getApiError(error))
        }
      } finally {
        if (isCurrent) setStatusLoading(false)
      }
    }

    loadApplication()
    return () => { isCurrent = false }
  }, [reloadKey])

  function validateForm() {
    const nextErrors = {}
    if (!proposedTopic.trim()) nextErrors.proposedTopic = 'يرجى إدخال الموضوع المقترح.'
    else if (proposedTopic.trim().length > 200) nextErrors.proposedTopic = 'يجب ألا يتجاوز الموضوع ٢٠٠ حرف.'
    if (!reason.trim()) nextErrors.reason = 'يرجى كتابة سبب رغبتك في التيسير.'
    else if (reason.trim().length < 5) nextErrors.reason = 'يجب ألا يقل السبب عن ٥ أحرف.'
    else if (reason.trim().length > 1000) nextErrors.reason = 'يجب ألا يتجاوز السبب ١٠٠٠ حرف.'
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (submitting || !validateForm()) return

    setSubmitting(true)
    setFormError('')
    try {
      const response = await axiosInstance.post('/facilitator-applications', {
        proposedTopic: proposedTopic.trim(),
        reason: reason.trim(),
      })
      setApplication(response.data.data)
      setProposedTopic('')
      setReason('')
      setFieldErrors({})
    } catch (error) {
      const errors = getValidationMessages(error.response?.data?.errors)
      if (Object.keys(errors).length > 0) setFieldErrors(errors)
      else if (error.response?.status === 409) setFormError('لديك طلب قيد المراجعة أو تمت الموافقة على طلب سابق.')
      else setFormError(getApiError(error))
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit = !application || application.status === 'Rejected'

  if (!statusLoading && !statusError && user.role === 'facilitator' && application?.status !== 'Approved') {
    return <Navigate to="/account/facilitator" replace />
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#49324F]" dir="rtl" lang="ar">
      <Navbar />
      <main className="mx-auto min-h-[60vh] w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <Link className="inline-flex items-center gap-2 text-sm font-bold text-[#805F7D] hover:text-[#49324F]" to="/account/member">العودة إلى حسابي <span aria-hidden="true">←</span></Link>
        <header className="mt-7 max-w-3xl">
          <p className="font-bold text-[#A35F56]">مجتمع يساندك</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">التقديم لتصبح ميسّراً في ونس</h1>
          <p className="mt-4 text-base leading-8 text-[#645D65] sm:text-lg">
            الميسّر يساعد على بناء مساحة آمنة للحوار والدعم بين الأقران. أخبرنا بالموضوع الذي ترغب في تيسيره ولماذا تود المشاركة في دعم المجتمع.
          </p>
        </header>

        <section className="mt-8 rounded-3xl border border-[#E9DCCB] bg-white p-5 shadow-sm sm:mt-10 sm:p-8">
          {statusLoading ? (
            <div className="rounded-xl bg-[#F8F5F1] p-6 text-center leading-7 text-[#645D65]" role="status">جارٍ تحميل حالة طلبك…</div>
          ) : statusError ? (
            <div className="rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
              <p>{statusError}</p>
              <button className="mt-4 rounded-lg border border-[#B86D62] px-4 py-2 font-bold" type="button" onClick={() => setReloadKey((current) => current + 1)}>إعادة المحاولة</button>
            </div>
          ) : application && application.status !== 'Rejected' ? (
            <ApplicationStatus application={application} />
          ) : (
            <>
              {application?.status === 'Rejected' && <ApplicationStatus application={application} />}
              <div className={application ? 'mt-8 border-t border-[#E9DCCB] pt-7' : ''}>
                <h2 className="text-2xl font-bold">{application ? 'إرسال طلب جديد' : 'نموذج التقديم'}</h2>
                <p className="mt-2 leading-7 text-[#645D65]">جميع الحقول مطلوبة. سيبقى طلبك قيد المراجعة حتى يبتّ فيه فريق ونس.</p>
                <form className="mt-6 space-y-5" noValidate onSubmit={submitApplication}>
                  <label className="block">
                    <span className="mb-2 block font-bold">الموضوع المقترح</span>
                    <input
                      className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]"
                      type="text"
                      name="proposedTopic"
                      required
                      maxLength={200}
                      value={proposedTopic}
                      onChange={(event) => { setProposedTopic(event.target.value); setFieldErrors((current) => ({ ...current, proposedTopic: '' })) }}
                      aria-invalid={Boolean(fieldErrors.proposedTopic)}
                      aria-describedby={fieldErrors.proposedTopic ? 'topic-error' : 'topic-help'}
                    />
                    <span className="mt-1 block text-sm text-[#766D77]" id="topic-help">حتى ٢٠٠ حرف.</span>
                    {fieldErrors.proposedTopic && <span className="mt-1 block text-sm text-[#A33E35]" id="topic-error" role="alert">{fieldErrors.proposedTopic}</span>}
                  </label>
                  <label className="block">
                    <span className="mb-2 block font-bold">لماذا ترغب في أن تصبح ميسّراً؟</span>
                    <textarea
                      className="min-h-36 w-full resize-y rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 leading-7 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]"
                      name="reason"
                      required
                      maxLength={1000}
                      value={reason}
                      onChange={(event) => { setReason(event.target.value); setFieldErrors((current) => ({ ...current, reason: '' })) }}
                      aria-invalid={Boolean(fieldErrors.reason)}
                      aria-describedby={fieldErrors.reason ? 'reason-error' : 'reason-help'}
                    />
                    <span className="mt-1 block text-sm text-[#766D77]" id="reason-help">اكتب من ٥ إلى ١٠٠٠ حرف.</span>
                    {fieldErrors.reason && <span className="mt-1 block text-sm text-[#A33E35]" id="reason-error" role="alert">{fieldErrors.reason}</span>}
                  </label>
                  {formError && <p className="rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{formError}</p>}
                  <button className="w-full rounded-xl bg-[#49324F] px-5 py-3 font-bold text-white transition hover:bg-[#38263E] disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-48" type="submit" disabled={submitting || !canSubmit || user.role !== 'member'}>
                    {submitting ? 'جارٍ إرسال الطلب…' : 'إرسال الطلب'}
                  </button>
                </form>
              </div>
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
