import { Link } from 'react-router-dom'

const links = [
  { label: 'الرئيسية', to: '/' },
  { label: 'الأخصائيون', to: '/#specialists' },
  { label: 'المجموعات', to: '/#groups' },
  { label: 'الفعاليات', to: '/#events' },
]

function Footer() {
  const columnLink = 'text-[11px] leading-[1.8] text-[#d4c9d4] no-underline hover:text-[#f0ad91]'

  return (
    <footer
      className="bg-[#302338] px-[max(24px,calc((100vw_-_1240px)/2))] pt-[42px] text-[#f8efe5] max-[850px]:px-6 max-[480px]:px-5 max-[480px]:pt-8"
      dir="rtl"
      lang="ar"
    >
      <div className="grid grid-cols-[1.45fr_.8fr_.8fr_1fr] gap-[42px] pb-[31px] max-[850px]:grid-cols-2 max-[850px]:gap-x-[35px] max-[850px]:gap-y-7 max-[480px]:gap-x-[18px] max-[480px]:gap-y-6">
        <div className="max-[850px]:col-span-full">
          <Link className="inline-flex items-center gap-[9px] text-[20px] font-extrabold text-[#fffaf4] no-underline" to="/">
            <span className="grid size-[34px] place-items-center rounded-full border border-[#e9dccb]/45 font-[Georgia,serif] text-[21px] text-[#f0ad91]" aria-hidden="true">
              و
            </span>
            وَنَس
          </Link>
          <p className="mt-[13px] max-w-[310px] text-[12px] leading-[1.9] text-[#c8bdca]">
            لأن المشاركة بتخفّف ثقل التجربة، يجمع وَنس أشخاصًا يمرّون بتحديات متشابهة، ليجدوا في الحديث والتواصل والمساندة شعورًا بأنهم ليسوا وحدهم
          </p>
        </div>
        <nav className="flex flex-col items-start gap-2.5" aria-label="روابط سريعة">
          <h2 className="mt-0.5 mb-[5px] text-[13px] font-bold text-wanas-beige">روابط سريعة</h2>
          {links.map((link) => (
            <Link className={columnLink} key={link.to} to={link.to}>{link.label}</Link>
          ))}
        </nav>
        <div className="flex flex-col items-start gap-2.5">
          <h2 className="mt-0.5 mb-[5px] text-[13px] font-bold text-wanas-beige">حسابك</h2>
          <Link className={columnLink} to="/register">إنشاء حساب</Link>
          <Link className={columnLink} to="/login">تسجيل الدخول</Link>
        </div>
        <div className="flex flex-col items-start gap-2.5">
          <h2 className="mt-0.5 mb-[5px] text-[13px] font-bold text-wanas-beige">تواصل معنا</h2>
          <p className="max-w-[220px] text-[11px] leading-[1.8] text-[#c8bdca]">
            بيانات التواصل الرسمية ستُضاف هنا لاحقاً.
          </p>
        </div>
      </div>
      <div className="flex justify-between gap-4 border-t border-[#e9dccb]/20 py-4 text-[10px] text-[#b9acba] max-[480px]:flex-col max-[480px]:gap-[7px]">
        <span>© {new Date().getFullYear()} وَنَس. جميع الحقوق محفوظة.</span>
        <span>رعاية · مجتمع · تواصل</span>
      </div>
    </footer>
  )
}

export default Footer
