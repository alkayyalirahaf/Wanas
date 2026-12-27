import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

function FacilitatorRequestDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [joinRequest, setJoinRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadRequest() {
      setLoading(true)
      setError('')
      setNotFound(false)
      setJoinRequest(null)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/facilitator/requests/${id}`)
        if (isCurrent) setJoinRequest(response.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(requestError.response?.data?.message || 'تعذر تحميل تفاصيل الطلب حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadRequest()

    return () => {
      isCurrent = false
    }
  }, [id, retryCount])

  async function updateRequestStatus(action) {
    if (!joinRequest) return

    const isApproving = action === 'approve'
    const actionLabel = isApproving ? 'قبول' : 'رفض'
    const confirmed = window.confirm(`هل أنت متأكد من ${actionLabel} طلب انضمام ${joinRequest.user?.name || ''}؟`)

    if (!confirmed) return

    setActionLoading(true)
    setActionError('')

    try {
      await api.patch(`/facilitator/requests/${id}/${action}`)
      const message = isApproving ? 'تم قبول طلب الانضمام.' : 'تم رفض طلب الانضمام.'
      navigate('/facilitator/requests', { replace: true, state: { message } })
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setActionError('لم يعد هذا الطلب قيد الانتظار أو أنه غير متاح لحسابك.')
      } else {
        setActionError(requestError.response?.data?.message || 'تعذر تحديث حالة الطلب حالياً.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/facilitator/requests">← العودة إلى طلبات الانضمام</Link>

        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل تفاصيل الطلب…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && notFound && (
          <div className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-6">
            <h1 className="text-2xl font-bold text-wanas-plum">الطلب غير متاح</h1>
            <p className="mt-2 leading-7 text-wanas-muted">قد لا يكون الطلب قيد الانتظار الآن، أو قد لا يتبع إحدى مجموعاتك.</p>
          </div>
        )}
        {!loading && !error && !notFound && joinRequest && (
          <article className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-5 sm:p-7">
            <p className="font-bold text-wanas-coral">طلب انضمام إلى مجموعة</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum">{joinRequest.group?.title || 'مجموعة غير متاحة'}</h1>

            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-wanas-line bg-white p-4">
                <dt className="text-sm text-wanas-muted">مقدم الطلب</dt>
                <dd className="mt-1 font-bold text-wanas-plum">{joinRequest.user?.name || 'مستخدم غير متاح'}</dd>
              </div>
              {joinRequest.user?.email && (
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">البريد الإلكتروني</dt>
                  <dd className="mt-1 font-semibold text-wanas-plum" dir="ltr">{joinRequest.user.email}</dd>
                </div>
              )}
              {joinRequest.status && (
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">حالة الطلب</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">{joinRequest.status === 'Pending' ? 'قيد الانتظار' : joinRequest.status}</dd>
                </div>
              )}
              {joinRequest.requestMessage && (
                <div className="rounded-xl border border-wanas-line bg-white p-4 sm:col-span-2">
                  <dt className="text-sm text-wanas-muted">رسالة مقدم الطلب</dt>
                  <dd className="mt-2 whitespace-pre-line leading-7 text-wanas-ink">{joinRequest.requestMessage}</dd>
                </div>
              )}
            </dl>

            {actionError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{actionError}</p>}
            {joinRequest.status === 'Pending' ? (
              <div className="mt-6 flex flex-wrap gap-3">
                <button className="rounded-xl bg-[#49654F] px-5 py-3 font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => updateRequestStatus('approve')} disabled={actionLoading}>
                  {actionLoading ? 'جارٍ المعالجة…' : 'قبول الطلب'}
                </button>
                <button className="rounded-xl border border-[#E6B9B2] bg-white px-5 py-3 font-bold text-[#8F433C] hover:bg-[#FFF4F1] disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => updateRequestStatus('reject')} disabled={actionLoading}>
                  {actionLoading ? 'جارٍ المعالجة…' : 'رفض الطلب'}
                </button>
              </div>
            ) : (
              <p className="mt-6 rounded-xl bg-wanas-beige p-4 text-wanas-plum" role="status">هذا الطلب لم يعد قيد الانتظار.</p>
            )}
          </article>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorRequestDetailsPage
