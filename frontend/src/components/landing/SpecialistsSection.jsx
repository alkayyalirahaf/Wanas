import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/axios.js'

function SpecialistCard({ specialist }) {
  const [imageFailed, setImageFailed] = useState(false)
  const name = specialist.user?.name || specialist.name || 'أخصائي'
  const profileImageUrl = specialist.user?.profileImageUrl
  const imagePath = typeof profileImageUrl === 'string' ? profileImageUrl.split('?')[0] : ''
  const isHeroImage = imagePath === '/images/hero-support.jpg' || imagePath.endsWith('/images/hero-support.jpg')
  const image = isHeroImage ? '' : profileImageUrl
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('') || 'و'

  let price = 'السعر عند التواصل'

  if (specialist.price != null && specialist.price !== '') {
    price = new Intl.NumberFormat('ar-JO', {
      style: 'currency',
      currency: 'JOD',
      maximumFractionDigits: 2,
    }).format(Number(specialist.price))
  }

  return (
    <article className="flex min-w-0 flex-col border border-wanas-line border-b-[3px] border-b-wanas-lavender bg-white">
      <div className="flex min-h-[118px] items-center justify-between bg-[#f2ece4] px-[21px] py-[19px] max-[480px]:min-h-[98px]">
        <div className="relative grid h-[76px] w-[76px] place-items-center overflow-hidden rounded-full border-[3px] border-[#fffdf9] bg-wanas-lavender text-[23px] font-bold text-wanas-plum">
          {initials}
          {image && !imageFailed && (
            <img
              className="absolute inset-0 h-full w-full object-cover"
              src={image}
              alt={name}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <span className="grid h-[27px] w-[27px] place-items-center rounded-full border border-wanas-coral text-[15px] font-bold text-wanas-coral" title="أخصائي معتمد" aria-label="أخصائي معتمد">
          ✓
        </span>
      </div>
      <div className="flex flex-1 flex-col px-[21px] pt-[19px] pb-[17px]">
        <span className="self-start text-[11px] font-bold text-wanas-coral">{specialist.specialty || 'دعم مهني'}</span>
        <h3 className="mt-[7px] mb-[5px] text-[19px] font-extrabold text-wanas-plum">{name}</h3>
        {specialist.bio && <p className="mt-[2px] mb-[16px] text-[12px] leading-[1.8] text-wanas-muted">{specialist.bio}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-[9px] border-t border-[#f0e9e0] py-[12px] text-[11px] text-[#625966]">
          {specialist.city && (
            <span className="inline-flex items-center gap-[5px]">
              <i className="text-[15px] text-wanas-coral">⌖</i>
              {specialist.city}
            </span>
          )}
          <span className="inline-flex items-center gap-[5px]">
            <i className="text-[15px] text-wanas-coral">◷</i>
            {price} <small className="text-[10px] text-[#8a818b]">/ جلسة</small>
          </span>
        </div>
        <Link className="flex min-h-[39px] items-center justify-between gap-[12px] border-t border-wanas-line text-[12px] font-bold text-wanas-plum no-underline hover:text-wanas-coral" to={`/specialists/${specialist.id}`}>
          عرض التفاصيل
          <span className="text-[16px]" aria-hidden="true">←</span>
        </Link>
      </div>
    </article>
  )
}

function SpecialistsSection() {
  const [specialists, setSpecialists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    async function fetchSpecialists() {
      try {
        const response = await api.get('/specialists')
        const list = response.data.data || []
        setSpecialists(list.slice(0, 3))
        setTotal(response.data.total ?? list.length)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    fetchSpecialists()
  }, [])

  return (
    <section className="border-b border-wanas-line pt-[77px] pb-[83px] scroll-mt-[25px] max-[720px]:pt-[58px] max-[720px]:pb-[62px]" id="specialists">
      <div className="mb-[30px] flex items-end justify-between gap-[28px] max-[720px]:mb-[22px]">
        <div className="max-w-[700px]">
          <h2 className="mt-[8px] mb-[7px] text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-wanas-plum max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">أخصائيون يبدؤون معك <em className="text-wanas-coral not-italic">من الإصغاء</em></h2>
          <p className="m-0 text-[14px] leading-[1.8] text-wanas-muted">تعرّف على مختصين معتمدين، واختر المساحة المهنية التي تناسبك.</p>
        </div>
      </div>

      {loading && <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-plum">جارٍ تحميل الأخصائيين…</div>}
      {!loading && error && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#e7b9ad] bg-[#fff7f3] p-[22px] text-center text-[14px] text-[#9b4f45]" role="alert">
          تعذر تحميل البيانات حالياً.
        </div>
      )}
      {!loading && !error && specialists.length === 0 && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-muted">لا يوجد أخصائيون متاحون حالياً.</div>
      )}
      {!loading && !error && specialists.length > 0 && (
        <div className="grid grid-cols-3 gap-[20px] max-[1000px]:grid-cols-2 max-[480px]:grid-cols-1 max-[480px]:gap-[15px]">
          {specialists.map((specialist) => (
            <SpecialistCard key={specialist.id} specialist={specialist} />
          ))}
        </div>
      )}
      {!loading && !error && total > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="inline-flex items-center gap-[10px] text-[13px] font-bold text-wanas-plum no-underline hover:text-wanas-coral max-[480px]:min-h-[38px]" to="/specialists">
            عرض الكل <span className="text-[16px]" aria-hidden="true">←</span>
          </Link>
        </div>
      )}
    </section>
  )
}

export default SpecialistsSection
