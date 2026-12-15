import { Link } from 'react-router-dom'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'

export default function MyBookingsPage() {
  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <Link className="font-semibold text-[#8F554D] hover:underline" to="/account/profile">← العودة إلى حسابي</Link>
        <header className="mt-6">
          <p className="font-semibold text-[#A35F56]">مواعيدك المهنية</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">حجوزاتي</h1>
          <p className="mt-3 leading-8 text-[#645D65]">يمكنك متابعة الحجوزات والمدفوعات من هذه الصفحة عند توفر واجهة القائمة.</p>
        </header>
        <section className="mt-8 rounded-2xl border border-[#E9DCCB] bg-white p-6 sm:p-8" role="status">
          <h2 className="text-xl font-bold">قائمة الحجوزات غير متاحة حالياً</h2>
          <p className="mt-3 leading-8 text-[#645D65]">الـ Backend الحالي يوفر إنشاء الحجز وإلغاءه، لكنه لا يوفر endpoint لعرض حجوزات العضو. لذلك لا يمكن عرض قائمة شخصية هنا دون إضافة API من جهة الخادم.</p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
