import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { useAuth } from '../context/authState'
import { rolePath } from './rolePath'
import { getApiError } from './apiMessages'

const topicLabels = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

export default function GroupsSection({ lazyLoad = false }) {
  const [groups, setGroups] = useState([])
  const [totalGroups, setTotalGroups] = useState(0)
  const [shouldLoad, setShouldLoad] = useState(!lazyLoad || typeof IntersectionObserver === 'undefined')
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const { isAuthenticated, user } = useAuth()
  const sectionRef = useRef(null)
  const loading = shouldLoad && !loaded

  useEffect(() => {
    if (!lazyLoad || shouldLoad) return undefined
    let isCurrent = true
    const observer = new IntersectionObserver((entries) => {
      if (isCurrent && entries.some((entry) => entry.isIntersecting)) setShouldLoad(true)
    }, { rootMargin: '300px 0px' })

    if (sectionRef.current) observer.observe(sectionRef.current)

    return () => {
      isCurrent = false
      observer.disconnect()
    }
  }, [lazyLoad, shouldLoad])

  useEffect(() => {
    if (!shouldLoad) return undefined
    let isCurrent = true
    const controller = new AbortController()

    axiosInstance.get('/groups', { skipAuth: true, signal: controller.signal })
      .then((response) => {
        if (!isCurrent) return
        const groupList = response.data?.data || []
        setGroups(groupList)
        setTotalGroups(response.data?.total || groupList.length)
      })
      .catch((requestError) => { if (isCurrent && !controller.signal.aborted) setError(getApiError(requestError)) })
      .finally(() => { if (isCurrent) setLoaded(true) })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [shouldLoad])

  const restrictedActionPath = isAuthenticated ? rolePath(user.role) : '/login'

  return (
    <section ref={sectionRef} className="content-section groups-section" id="groups">
      <div className="section-heading-row"><div className="section-heading-copy"><span className="section-kicker">مجتمع يساندك</span><h2>في القروب، <em>نجد الونس.</em></h2><p>مساحات عامة تجمع أشخاصاً يتبادلون الخبرة والمساندة باحترام.</p></div><span className="section-side-note">تجارب مختلفة، وشعور مشترك بالانتماء</span></div>
      {loading && <div className="section-state">جارٍ تحميل القروبات…</div>}
      {!loading && error && <div className="section-state error-state" role="alert">{error}</div>}
      {!loading && !error && groups.length === 0 && <div className="section-state empty-state">لا توجد قروبات عامة متاحة حالياً.</div>}
      {!loading && !error && groups.length > 0 && <div className="group-grid">
        {groups.slice(0, 3).map((group) => (
          <article className="group-card" key={group.id}>
            <div className="group-cover"><img src={group.coverImageUrl || '/images/group-community.jpg'} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = '/images/group-community.jpg' }} /><span className="group-cover-label">مساحة دعم عامة</span></div>
            <div className="group-card-body"><span className="group-topic">{topicLabels[group.topic] || 'مجتمع دعم'}</span><h3>{group.title}</h3>{group.description && <p>{group.description}</p>}
              <div className="group-card-bottom"><span>◉ {group.memberships_count ?? 0} عضواً</span><Link className="card-action" to={restrictedActionPath}>{isAuthenticated ? 'تابع من حسابك' : 'سجّل الدخول للانضمام'}<span aria-hidden="true">←</span></Link></div>
            </div>
          </article>
        ))}
      </div>}
      {!loading && !error && totalGroups > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="button-text" to="/groups">عرض الكل <span aria-hidden="true">←</span></Link>
        </div>
      )}
    </section>
  )
}
