import { useEffect, useState } from 'react'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

function FacilitatorDashboard() {
  const [totals, setTotals] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function loadDashboard() {
      setLoading(true)
      setError('')

      try {
        const [groupsResponse, eventsResponse, requestsResponse] = await Promise.all([
          api.get('/facilitator/groups'),
          api.get('/facilitator/events'),
          api.get('/facilitator/requests'),
        ])

        if (!isCurrent) return

        setTotals({
          groups: Number(groupsResponse.data?.total || 0),
          events: Number(eventsResponse.data?.total || 0),
          pendingRequests: Number(requestsResponse.data?.total || 0),
        })
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.response?.data?.message || 'تعذر تحميل ملخص لوحة التحكم حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      isCurrent = false
    }
  }, [retryCount])

  const summaryCards = [
    { label: 'مجموعاتي', value: totals?.groups },
    { label: 'فعالياتي', value: totals?.events },
    { label: 'طلبات الانضمام قيد المراجعة', value: totals?.pendingRequests },
  ]

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <p className="font-bold text-wanas-coral">مساحة إدارة مجموعاتك وفعالياتك</p>
        <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum sm:text-4xl">لوحة تحكم الميسّر</h1>
        <p className="mt-3 leading-7 text-wanas-muted">تابع مجموعاتك وفعالياتك وطلبات الانضمام من مكان واحد.</p>

        {loading && <p className="mt-7 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل ملخص لوحة التحكم…</p>}
        {!loading && error && (
          <div className="mt-7 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((currentCount) => currentCount + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && totals && (
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {summaryCards.map((card) => (
              <article className="rounded-2xl border border-wanas-line bg-wanas-cream p-5" key={card.label}>
                <h2 className="text-sm font-bold text-wanas-muted">{card.label}</h2>
                <p className="mt-3 text-3xl font-extrabold text-wanas-plum" aria-live="polite">{card.value}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorDashboard
