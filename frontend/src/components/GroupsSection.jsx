import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/authState'
import { API_URL } from '../context/apiConfig'
import { rolePath } from './rolePath'
import { getApiError } from './apiMessages'

const topicLabels = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

export default function GroupsSection() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { isAuthenticated, user } = useAuth()

  useEffect(() => {
    axios.get(`${API_URL}/groups`)
      .then((response) => setGroups(response.data?.data || []))
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [])

  const restrictedActionPath = isAuthenticated ? rolePath(user.role) : '/login'

  return (
    <section className="content-section groups-section" id="groups">
      <div className="section-heading-row"><div className="section-heading-copy"><span className="section-kicker">مجتمع يساندك</span><h2>في القروب، <em>نجد الونس.</em></h2><p>مساحات عامة تجمع أشخاصاً يتبادلون الخبرة والمساندة باحترام.</p></div><span className="section-side-note">تجارب مختلفة، وشعور مشترك بالانتماء</span></div>
      {loading && <div className="section-state">جارٍ تحميل القروبات…</div>}
      {!loading && error && <div className="section-state error-state" role="alert">{error}</div>}
      {!loading && !error && groups.length === 0 && <div className="section-state empty-state">لا توجد قروبات عامة متاحة حالياً.</div>}
      {!loading && !error && groups.length > 0 && <div className="group-grid">
        {groups.map((group) => (
          <article className="group-card" key={group.id}>
            <div className="group-cover"><img src={group.coverImageUrl || '/images/group-community.jpg'} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = '/images/group-community.jpg' }} /><span className="group-cover-label">مساحة دعم عامة</span></div>
            <div className="group-card-body"><span className="group-topic">{topicLabels[group.topic] || 'مجتمع دعم'}</span><h3>{group.title}</h3>{group.description && <p>{group.description}</p>}
              <div className="group-card-bottom"><span>◉ {group.memberships_count ?? 0} عضواً</span><Link className="card-action" to={restrictedActionPath}>{isAuthenticated ? 'تابع من حسابك' : 'سجّل الدخول للانضمام'}<span aria-hidden="true">←</span></Link></div>
            </div>
          </article>
        ))}
      </div>}
    </section>
  )
}
