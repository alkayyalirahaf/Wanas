import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import DashboardNavIcon from '../../components/layout/DashboardNavIcon.jsx'
import api from '../../services/axios.js'

function isValidEarningsValue(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value)
  }

  if (typeof value !== 'string' || value.trim() === '') {
    return false
  }

  return Number.isFinite(Number(value))
}

function SpecialistDashboard() {
  const user = useSelector((state) => state.auth.user)
  const [earnings, setEarnings] = useState(null)
  const [earningsLoading, setEarningsLoading] = useState(true)
  const [earningsError, setEarningsError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const status = String(user?.status || '').toLowerCase()
  const isPending = status === 'pending'
  const isRejected = status === 'rejected'
  const isStatusUnknown = !['active', 'approved', 'pending', 'rejected'].includes(status)

  const quickLinks = [
    { label: 'المواعيد المتاحة', description: 'أدر أوقات توفر الجلسات.', to: '/specialist/availability', icon: 'clock' },
    { label: 'الحجوزات', description: 'راجع حجوزات جلساتك.', to: '/specialist/bookings', icon: 'calendar' },
    { label: 'الفعاليات', description: 'تابع فعالياتك المستقلة.', to: '/specialist/events', icon: 'calendar' },
    { label: 'معلومات الحساب', description: 'راجع معلوماتك المهنية.', to: '/specialist/profile', icon: 'profile' },
  ]

  useEffect(() => {
    async function loadEarnings() {
      setEarningsLoading(true)
      setEarningsError('')

      try {
        const response = await api.get('/specialist/earnings/summary')
        const summary = response.data?.data
        const values = [
          summary?.grossCollected,
          summary?.platformCommission,
          summary?.specialistShare,
        ]

        if (!values.every(isValidEarningsValue)) {
          setEarningsError('تعذر تحميل بيانات الأرباح. حاول مرة أخرى.')
          return
        }

        setEarnings({
          grossCollected: Number(summary.grossCollected),
          platformCommission: Number(summary.platformCommission),
          specialistShare: Number(summary.specialistShare),
        })
      } catch (requestError) {
        if (requestError.response?.status === 401 || requestError.response?.status === 403) {
          setEarningsError('لا يمكن تحميل بيانات الأرباح لهذا الحساب حالياً.')
        } else {
          setEarningsError('تعذر تحميل بيانات الأرباح. حاول مرة أخرى.')
        }
      } finally {
        setEarningsLoading(false)
      }
    }

    loadEarnings()
  }, [retryCount])

  function formatAmount(value) {
    return value.toFixed(2)
  }

  return (
    <SpecialistLayout>
      <div className="space-y-5">
        <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-6">
          <p className="text-sm font-bold text-wanas-coral">لوحة التحكم</p>
          <h1 className="mt-1 text-2xl font-extrabold text-wanas-plum sm:text-3xl">
            أهلاً {user?.name || 'بك'}
          </h1>
        </section>

        <section aria-labelledby="specialist-earnings-heading" className="rounded-2xl border border-wanas-line bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <h2 id="specialist-earnings-heading" className="text-lg font-extrabold text-wanas-plum">الأرباح</h2>
            <p className="mt-1 text-sm text-wanas-muted">توزيع المبالغ المسددة بنجاح حسب سياسة العمولة.</p>
          </div>

          {earningsLoading && (
            <p className="rounded-xl bg-wanas-cream p-4 text-sm text-wanas-muted" role="status">
              جارٍ تحميل بيانات الأرباح…
            </p>
          )}

          {!earningsLoading && earningsError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6B9B2] bg-[#FFF8F6] p-4 text-sm text-[#8F433C]" role="alert">
              <p>{earningsError}</p>
              <button
                className="min-h-10 rounded-lg border border-[#E6B9B2] bg-white px-3 font-bold text-[#8F433C] hover:bg-[#FFF1ED]"
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {!earningsLoading && !earningsError && earnings && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-wanas-line bg-wanas-cream p-4">
                  <p className="text-sm text-wanas-muted">إجمالي المدفوعات الناجحة</p>
                  <p className="mt-2 text-xl font-extrabold text-wanas-plum" dir="ltr">{formatAmount(earnings.grossCollected)}</p>
                </div>
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <p className="text-sm text-wanas-muted">عمولة منصة ونس (15%)</p>
                  <p className="mt-2 text-xl font-extrabold text-wanas-plum" dir="ltr">{formatAmount(earnings.platformCommission)}</p>
                </div>
                <div className="rounded-xl border border-wanas-lavender bg-[#F8F5F8] p-4">
                  <p className="text-sm text-wanas-muted">حصتك من الحجوزات (85%)</p>
                  <p className="mt-2 text-xl font-extrabold text-wanas-plum" dir="ltr">{formatAmount(earnings.specialistShare)}</p>
                </div>
              </div>
              {Number(earnings.grossCollected) === 0 && (
                <p className="mt-3 rounded-xl bg-wanas-cream px-4 py-3 text-sm text-wanas-muted">
                  لا توجد مدفوعات ناجحة لعرضها حتى الآن.
                </p>
              )}
              <p className="mt-3 text-xs leading-6 text-wanas-muted">
                حصة الأخصائي محسوبة من مدفوعات العملاء الناجحة، ولا تعني أن المبلغ قد حُوّل أو دُفع إلى حساب بنكي. لا تحفظ السجلات عملة كل دفعة، لذلك تظهر الأرقام دون تحديد عملة.
              </p>
            </>
          )}
        </section>

        {isPending && (
          <div className="flex gap-3 rounded-2xl border border-[#E7C99B] bg-[#FFF8EC] p-4 text-[#795A27]" role="status">
            <span className="mt-0.5 shrink-0" aria-hidden="true">ⓘ</span>
            <p className="leading-7">
              حسابك قيد المراجعة. لن تتمكن من استقبال الحجوزات أو إنشاء الفعاليات حتى تتم الموافقة على حسابك.
            </p>
          </div>
        )}

        {isRejected && (
          <div className="rounded-2xl border border-[#E6B9B2] bg-[#FFF8F6] p-4 text-[#8F433C]" role="status">
            <p className="font-bold">لم تتم الموافقة على حساب الأخصائي.</p>
          </div>
        )}

        {isStatusUnknown && (
          <p className="rounded-2xl border border-wanas-line bg-white p-4 text-sm text-wanas-muted" role="status">
            حالة حساب الأخصائي غير متاحة حالياً.
          </p>
        )}

        <section aria-labelledby="specialist-shortcuts-heading">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 id="specialist-shortcuts-heading" className="text-lg font-extrabold text-wanas-plum">الوصول السريع</h2>
              <p className="mt-1 text-sm text-wanas-muted">انتقل مباشرة إلى مهام حسابك.</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {quickLinks.map((item) => (
              <Link
                className="group flex min-h-24 items-center gap-4 rounded-2xl border border-wanas-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-wanas-lavender hover:shadow-md"
                key={item.to}
                to={item.to}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-wanas-cream text-wanas-plum transition group-hover:bg-[#F4EEF3]">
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
      </div>
    </SpecialistLayout>
  )
}

export default SpecialistDashboard
