import { useState } from 'react'
import { Link } from 'react-router-dom'

function SpecialistCard({ specialist }) {
  const [imageFailed, setImageFailed] = useState(false)
  const name = specialist.user?.name || 'مختص'
  const profileImageUrl = specialist.user?.profileImageUrl
  const imagePath = typeof profileImageUrl === 'string' ? profileImageUrl.split('?')[0] : ''
  const isHeroImage = imagePath === '/images/hero-support.jpg' || imagePath.endsWith('/images/hero-support.jpg')
  const image = isHeroImage ? '' : profileImageUrl
  const nameParts = name.trim().split(/\s+/)
  let initials = ''

  if (nameParts[0]) initials += nameParts[0][0]
  if (nameParts[1]) initials += nameParts[1][0]
  if (!initials) initials = 'و'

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
        <div className="relative grid size-[76px] place-items-center overflow-hidden rounded-full border-[3px] border-[#fffdf9] bg-wanas-lavender text-[23px] font-bold text-wanas-plum">
          {initials}
          {image && !imageFailed && (
            <img
              className="absolute inset-0 size-full object-cover"
              src={image}
              alt={name}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <span className="grid size-[27px] place-items-center rounded-full border border-wanas-coral text-[15px] font-bold text-wanas-coral" title="أخصائي معتمد" aria-label="أخصائي معتمد">
          ✓
        </span>
      </div>
      <div className="flex flex-1 flex-col px-[21px] pt-[19px] pb-[17px]">
        <span className="self-start text-[11px] font-bold text-wanas-coral">{specialist.specialty || 'دعم مهني'}</span>
        <h3 className="mt-[7px] mb-[5px] text-[19px] font-extrabold text-wanas-plum">{name}</h3>
        {specialist.bio && (
          <p className="mt-0.5 mb-4 text-[12px] leading-[1.8] text-wanas-muted">{specialist.bio}</p>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-[9px] border-t border-[#f0e9e0] py-3 text-[11px] text-[#625966]">
          {specialist.city && (
            <span className="inline-flex items-center gap-[5px]">
              <i className="text-[15px] text-wanas-coral not-italic">⌖</i>
              {specialist.city}
            </span>
          )}
          <span className="inline-flex items-center gap-[5px]">
            <i className="text-[15px] text-wanas-coral not-italic">◷</i>
            {price} <small className="text-[10px] text-[#8a818b]">/ جلسة</small>
          </span>
        </div>
        <Link className="flex min-h-[39px] items-center justify-between gap-3 border-t border-wanas-line text-[12px] font-bold text-wanas-plum no-underline hover:text-wanas-coral" to={`/specialists/${specialist.id}`}>
          عرض التفاصيل
          <span className="text-[16px]" aria-hidden="true">←</span>
        </Link>
      </div>
    </article>
  )
}

export default SpecialistCard
