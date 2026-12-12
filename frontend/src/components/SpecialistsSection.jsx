import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/authState'
import { API_URL } from '../context/apiConfig'
import { rolePath } from './rolePath'
import { getApiError } from './apiMessages'

function specialistInitials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('') || 'و'
}

function specialistPrice(price) {
  if (price === null || price === undefined || price === '') return 'السعر عند التواصل'
  return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 2 }).format(Number(price))
}

export default function SpecialistsSection() {
  const [specialists, setSpecialists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { isAuthenticated, user } = useAuth()

  useEffect(() => {
    axios.get(`${API_URL}/specialists`)
      .then((response) => setSpecialists(response.data?.data || []))
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [])

  const restrictedActionPath = isAuthenticated ? rolePath(user.role) : '/login'

  return (
    <section className="content-section specialists-section" id="specialists">
      <div className="section-heading-row">
        <div className="section-heading-copy"><span className="section-kicker">دعم مهني موثوق</span><h2>أخصائيون يبدؤون معك <em>من الإصغاء</em></h2><p>تعرّف على مختصين معتمدين، واختر المساحة المهنية التي تناسبك.</p></div>
        <span className="section-side-note">كل شخص يستحق أن يجد من يصغي إليه</span>
      </div>
      {loading && <div className="section-state">جارٍ تحميل الأخصائيين…</div>}
      {!loading && error && <div className="section-state error-state" role="alert">{error}</div>}
      {!loading && !error && specialists.length === 0 && <div className="section-state empty-state">لا يوجد أخصائيون متاحون للعرض حالياً. تفقّد الصفحة لاحقاً.</div>}
      {!loading && !error && specialists.length > 0 && <div className="specialist-grid">
        {specialists.map((specialist) => {
          const name = specialist.user?.name || 'مختص'
          const image = specialist.user?.profileImageUrl
          return (
            <article className="specialist-card" key={specialist.id}>
              <div className="specialist-card-top"><div className="specialist-avatar"><span>{specialistInitials(name)}</span>{image && <img src={image} alt={name} loading="lazy" onError={(event) => event.currentTarget.remove()} />}</div><span className="verified-mark" title="أخصائي معتمد" aria-label="أخصائي معتمد">✓</span></div>
              <div className="specialist-card-body"><span className="specialty-tag">{specialist.specialty || 'دعم مهني'}</span><h3>{name}</h3>{specialist.bio && <p>{specialist.bio}</p>}
                <div className="specialist-meta">{specialist.city && <span><i>⌖</i>{specialist.city}</span>}<span><i>◷</i>{specialistPrice(specialist.price)} <small>/ جلسة</small></span></div>
                <Link className="card-action" to={restrictedActionPath}>{isAuthenticated ? 'تابع من حسابك' : 'سجّل الدخول للحجز'}<span aria-hidden="true">←</span></Link>
              </div>
            </article>
          )
        })}
      </div>}
    </section>
  )
}
