import { useSelector } from 'react-redux'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'

function SpecialistDashboard() {
  const user = useSelector((state) => state.auth.user)

  let statusTitle = 'حالة الحساب غير محددة'
  let statusMessage = 'لا تتوفر حالة واضحة للحساب حالياً. يرجى المحاولة لاحقاً أو التواصل مع الدعم.'
  let statusClassName = 'border-wanas-line bg-white text-wanas-ink'

  if (user?.status === 'Pending') {
    statusTitle = 'طلبك قيد المراجعة'
    statusMessage = 'يراجع فريق ونس بياناتك ووثائقك. ستتمكن من استخدام خدمات الأخصائي بعد الموافقة.'
    statusClassName = 'border-wanas-lavender bg-white text-wanas-plum'
  } else if (user?.status === 'Active') {
    statusTitle = 'حسابك مفعّل'
    statusMessage = 'تمت الموافقة على حسابك، ويمكنك استخدام خدمات الأخصائي المتاحة.'
    statusClassName = 'border-[#C9D8C9] bg-[#F5F8F3] text-[#49654F]'
  } else if (user?.status === 'Rejected') {
    statusTitle = 'لم تتم الموافقة على الطلب'
    statusMessage = 'لم تتم الموافقة على طلب الأخصائي. لا يظهر سبب الرفض ضمن بيانات الحساب المتاحة حالياً.'
    statusClassName = 'border-[#E6B9B2] bg-[#FFF8F6] text-[#8F433C]'
  }

  return (
    <SpecialistLayout>
      <section className="rounded-2xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <p className="font-semibold text-wanas-coral">مساحة الأخصائي</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">
          أهلاً {user?.name || 'بك'}
        </h1>
        <p className="mt-3 max-w-2xl leading-7 text-wanas-muted">
          من هنا يمكنك الوصول إلى أدوات حسابك ومتابعة حالة طلب الأخصائي.
        </p>
      </section>

      <section className={`mt-5 rounded-2xl border p-5 sm:p-7 ${statusClassName}`} aria-labelledby="specialist-account-status">
        <p className="text-sm font-semibold">حالة الحساب</p>
        <h2 id="specialist-account-status" className="mt-2 text-xl font-extrabold">
          {statusTitle}
        </h2>
        <p className="mt-2 leading-7">{statusMessage}</p>
      </section>
    </SpecialistLayout>
  )
}

export default SpecialistDashboard
