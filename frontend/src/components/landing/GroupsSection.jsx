import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/axios.js'

const topics = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
  'stress-management': 'إدارة التوتر',
  'communication-skills': 'مهارات التواصل',
  'work-life-balance': 'التوازن بين العمل والحياة',
  'reading-mindfulness': 'القراءة والتأمل',
  'peer-support': 'الدعم وتبادل الخبرات',
}

function GroupCard({ group }) {
  const coverImage = group.coverImageUrl || '/images/group-community.jpg'
  const topic = topics[group.topic] || 'مجتمع دعم'

  function handleImageError(event) {
    if (!event.currentTarget.src.endsWith('/images/group-community.jpg')) {
      event.currentTarget.src = '/images/group-community.jpg'
    }
  }

  return (
    <article className="group min-w-0 overflow-hidden border border-wanas-line bg-white">
      <div className="relative h-[205px] overflow-hidden bg-wanas-beige after:pointer-events-none after:absolute after:inset-[35%_0_0] after:bg-linear-to-b after:from-transparent after:to-wanas-ink/35 max-[480px]:h-[190px]">
        <img className="block h-full w-full object-cover transition-transform duration-[250ms] group-hover:scale-[1.025]"
          src={coverImage}
          alt=""
          loading="lazy"
          onError={handleImageError}
        />
        <span className="absolute right-[14px] bottom-[13px] z-1 bg-wanas-cream px-[10px] py-[7px] text-[10px] font-bold text-wanas-plum">مساحة دعم عامة</span>
      </div>
      <div className="flex min-h-[206px] flex-col px-[19px] pt-[17px] pb-[14px]">
        <span className="self-start text-[11px] font-bold text-wanas-coral">{topic}</span>
        <h3 className="mt-[7px] mb-[5px] text-[19px] font-extrabold text-wanas-plum">{group.title}</h3>
        {group.description && <p className="mt-[2px] mb-[16px] text-[12px] leading-[1.8] text-wanas-muted line-clamp-3">{group.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-[10px] border-t border-[#f0e9e0] pt-[10px]">
          <span className="whitespace-nowrap text-[10px] text-[#756b78]">◉ {group.memberships_count ?? 0} عضواً</span>
          <Link className="flex min-h-[39px] flex-1 items-center justify-end gap-[12px] text-[12px] font-bold text-wanas-plum no-underline hover:text-wanas-coral" to={`/groups/${group.id}`}>
            عرض التفاصيل
            <span className="text-[16px]" aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </article>
  )
}

function GroupsSection() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    async function fetchGroups() {
      try {
        const response = await api.get('/groups')
        const list = response.data.data || []
        setGroups(list.slice(0, 3))
        setTotal(response.data.total ?? list.length)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    fetchGroups()
  }, [])

  return (
    <section className="border-b border-wanas-line pt-[77px] pb-[83px] scroll-mt-[25px] max-[720px]:pt-[58px] max-[720px]:pb-[62px]" id="groups">
      <div className="mb-[30px] flex items-end justify-between gap-[28px] max-[720px]:mb-[22px]">
        <div className="max-w-[700px]">
          <span className="text-[13px] font-bold text-wanas-coral">مجتمع يساندك</span>
          <h2 className="mt-[8px] mb-[7px] text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-wanas-plum max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">في المجموعات، <em className="text-wanas-coral not-italic">نجد الونس.</em></h2>
          <p className="m-0 text-[14px] leading-[1.8] text-wanas-muted">مساحات عامة تجمع أشخاصاً يتبادلون الخبرة والمساندة باحترام.</p>
        </div>
        <span className="max-w-[185px] border-s-2 border-wanas-coral ps-[14px] text-[11px] leading-[1.8] text-[#837a84] max-[1000px]:hidden">تجارب مختلفة، وشعور مشترك بالانتماء</span>
      </div>

      {loading && <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-plum">جارٍ تحميل القروبات…</div>}
      {!loading && error && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#e7b9ad] bg-[#fff7f3] p-[22px] text-center text-[14px] text-[#9b4f45]" role="alert">
          تعذر تحميل البيانات حالياً.
        </div>
      )}
      {!loading && !error && groups.length === 0 && (
        <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-muted">لا توجد قروبات عامة متاحة حالياً.</div>
      )}
      {!loading && !error && groups.length > 0 && (
        <div className="grid grid-cols-3 gap-[20px] max-[1000px]:grid-cols-2 max-[480px]:grid-cols-1 max-[480px]:gap-[15px]">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      )}
      {!loading && !error && total > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="inline-flex items-center gap-[10px] text-[13px] font-bold text-wanas-plum no-underline hover:text-wanas-coral max-[480px]:min-h-[38px]" to="/groups">
            عرض الكل <span className="text-[16px]" aria-hidden="true">←</span>
          </Link>
        </div>
      )}
    </section>
  )
}

export default GroupsSection
