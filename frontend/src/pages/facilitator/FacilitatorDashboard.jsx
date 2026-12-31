import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import DashboardNavIcon from '../../components/layout/DashboardNavIcon.jsx'
import api from '../../services/axios.js'

function FacilitatorDashboard() {
  const user = useSelector((state) => state.auth.user)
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
    { label: 'مجموعاتي', value: totals?.groups, icon: 'groups', tone: 'bg-[#F4EEF3] text-wanas-plum' },
    { label: 'فعالياتي', value: totals?.events, icon: 'calendar', tone: 'bg-[#FFF1EB] text-[#A75542]' },
    { label: 'طلبات الانضمام قيد المراجعة', value: totals?.pendingRequests, icon: 'requests', tone: 'bg-[#F1EDF5] text-wanas-plum' },
  ]

  const quickLinks = [
    { label: 'قروباتي', description: 'تابع قروباتك وإدارتها.', to: '/facilitator/groups', icon: 'groups' },
    { label: 'طلبات الانضمام', description: 'راجع الطلبات الواردة لقروباتك.', to: '/facilitator/requests', icon: 'requests' },
    { label: 'فعالياتي', description: 'افتح فعالياتك ومواعيدها.', to: '/facilitator/events', icon: 'calendar' },
    { label: 'معلومات الحساب', description: 'راجع معلومات حسابك.', to: '/account/profile', icon: 'profile' },
  ]

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-7">
        <p className="text-sm font-bold text-wanas-coral">ملخص نشاطك</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">
          أهلاً {user?.name || 'بك'}
        </h1>
        <p className="mt-2 leading-7 text-wanas-muted">تابع القروبات والفعاليات وطلبات الانضمام من مكان واحد.</p>

        {loading && <p className="mt-5 rounded-2xl bg-wanas-cream p-6 text-center text-wanas-muted" role="status">جارٍ تحميل ملخص لوحة التحكم…</p>}
        {!loading && error && (
          <div className="mt-5 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && totals && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summaryCards.map((card) => (
              <article className="rounded-2xl border border-wanas-line bg-wanas-cream p-4 sm:p-5" key={card.label}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="max-w-48 text-sm font-bold leading-6 text-wanas-muted">{card.label}</h2>
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${card.tone}`}>
                    <DashboardNavIcon name={card.icon} />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-extrabold leading-none text-wanas-plum" aria-live="polite">{card.value}</p>
              </article>
            ))}
          </div>
        )}

        <section className="mt-7 border-t border-wanas-line pt-5" aria-labelledby="facilitator-shortcuts-heading">
          <h2 id="facilitator-shortcuts-heading" className="text-lg font-extrabold text-wanas-plum">الوصول السريع</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {quickLinks.map((item) => (
              <Link
                className="group flex min-h-20 items-center gap-4 rounded-2xl border border-wanas-line bg-white p-4 transition hover:border-wanas-lavender hover:shadow-sm"
                key={item.to}
                to={item.to}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wanas-cream text-wanas-plum transition group-hover:bg-[#F4EEF3]">
                  <DashboardNavIcon name={item.icon} />
                </span>
                <span>
                  <span className="block font-bold text-wanas-plum">{item.label}</span>
                  <span className="mt-1 block text-sm leading-5 text-wanas-muted">{item.description}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorDashboard
