import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import api from '../services/axios.js'

const topics = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

const locations = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function GroupDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const [group, setGroup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsError, setEventsError] = useState(false)

  function handleJoinClick() {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
          },
        },
      })
    }
  }

  useEffect(() => {
    let isCurrent = true

    async function fetchGroup() {
      setLoading(true)
      setGroup(null)
      setError(false)
      setNotFound(false)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/groups/${id}`)
        if (isCurrent) setGroup(response.data?.data || null)
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(true)
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    fetchGroup()

    return () => {
      isCurrent = false
    }
  }, [id])

  useEffect(() => {
    let isCurrent = true

    async function fetchGroupEvents() {
      setEvents([])
      setEventsError(false)

      if (!group || group.isPrivate) {
        setEventsLoading(false)
        return
      }

      setEventsLoading(true)

      try {
        const response = await api.get(`/groups/${group.id}/events`)
        if (isCurrent) setEvents(Array.isArray(response.data?.data) ? response.data.data : [])
      } catch {
        if (isCurrent) setEventsError(true)
      } finally {
        if (isCurrent) setEventsLoading(false)
      }
    }

    fetchGroupEvents()

    return () => {
      isCurrent = false
    }
  }, [group])

  return (
    <PublicLayout>
      <main className="min-h-[60vh] bg-wanas-cream px-4 py-8 text-wanas-plum sm:px-6 sm:py-12">
        <div className="mx-auto max-w-6xl">
          <Link className="inline-flex items-center gap-2 font-bold text-wanas-lavender hover:text-wanas-plum" to="/groups">
            <span aria-hidden="true">→</span>
            العودة إلى المجموعات
          </Link>

          {loading && (
            <p className="mt-8 rounded-2xl border border-wanas-line bg-white px-5 py-12 text-center text-wanas-muted" role="status">
              جارٍ تحميل تفاصيل المجموعة…
            </p>
          )}
          {!loading && error && (
            <section className="mt-8 rounded-2xl border border-[#e6b9b2] bg-[#fff4f1] p-6 text-[#8f433c]" role="alert">
              <h1 className="text-2xl font-bold">تعذر تحميل المجموعة</h1>
              <p className="mt-2 leading-7">حدثت مشكلة أثناء تحميل التفاصيل. حاول مرة أخرى لاحقاً.</p>
            </section>
          )}
          {!loading && notFound && (
            <section className="mt-8 rounded-2xl border border-wanas-line bg-white p-6 text-wanas-muted" role="status">
              <h1 className="text-2xl font-bold text-wanas-plum">لم نعثر على هذه المجموعة</h1>
              <p className="mt-2 leading-7">قد تكون المجموعة غير متاحة أو أن رابطها غير صحيح.</p>
            </section>
          )}
          {!loading && !error && !notFound && group && (
            <>
              <article className="mt-7 overflow-hidden rounded-3xl border border-wanas-line bg-white shadow-sm">
                <div className="flex min-h-48 items-center justify-center bg-linear-to-br from-[#f3ede5] to-wanas-beige sm:min-h-64">
                  {group.coverImageUrl ? (
                    <img className="h-48 w-full object-cover sm:h-64" src={group.coverImageUrl} alt="" />
                  ) : (
                    <span className="flex size-24 items-center justify-center rounded-full border border-white/70 bg-white/70 text-5xl font-bold text-wanas-lavender" aria-hidden="true">
                      و
                    </span>
                  )}
                </div>

                <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:p-10">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#f5ebe5] px-3 py-1 text-sm font-bold text-wanas-coral">
                        {topics[group.topic] || group.topic || 'مجتمع دعم'}
                      </span>
                      <span className="rounded-full bg-[#eef3ed] px-3 py-1 text-sm font-semibold text-[#49654f]">
                        {group.isPrivate ? 'مجموعة خاصة' : 'مجموعة عامة'}
                      </span>
                    </div>
                    <h1 className="mt-4 text-3xl leading-tight font-bold sm:text-4xl">{group.title}</h1>
                    {group.description && (
                      <p className="mt-5 whitespace-pre-line text-base leading-8 text-wanas-muted">{group.description}</p>
                    )}
                  </div>

                  <aside className="space-y-4 rounded-2xl bg-[#f8f5f1] p-5">
                    {group.active_members_count != null && (
                      <div>
                        <p className="text-sm text-wanas-muted">الأعضاء النشطون</p>
                        <p className="mt-1 text-2xl font-bold">{group.active_members_count}</p>
                      </div>
                    )}
                    {group.owner && (
                      <div className="border-t border-wanas-line pt-4">
                        <p className="text-sm text-wanas-muted">ميسّر المجموعة</p>
                        <div className="mt-2 flex items-center gap-3">
                          {group.owner.profileImageUrl && (
                            <img className="size-11 rounded-full object-cover" src={group.owner.profileImageUrl} alt="" />
                          )}
                          <div>
                            <p className="font-bold">{group.owner.name}</p>
                            {group.owner.role && (
                              <p className="mt-0.5 text-sm text-wanas-muted">
                                {group.owner.role === 'facilitator' ? 'ميسّر' : 'منظّم المجموعة'}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </aside>
                </div>
              </article>

              <section className="mt-6 rounded-3xl border border-wanas-line bg-white p-5 sm:p-8">
                <h2 className="text-2xl font-bold">مساحة للتواصل والدعم</h2>
                <p className="mt-2 leading-7 text-wanas-muted">
                  اتخذ خطوتك بالوتيرة التي تناسبك. نحرص على الاحترام والخصوصية بين أعضاء وَنَس.
                </p>
                <button
                  className="mt-5 w-full rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wanas-coral disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  type="button"
                  onClick={handleJoinClick}
                  disabled={isAuthenticated}
                >
                  {isAuthenticated ? 'سيتم تفعيل الانضمام لاحقاً' : 'طلب الانضمام'}
                </button>
                {!isAuthenticated && (
                  <p className="mt-2 text-sm text-wanas-muted">سجّل الدخول للمتابعة إلى طلب الانضمام.</p>
                )}
              </section>

              <section className="mt-6 rounded-3xl border border-wanas-line bg-white p-5 sm:p-8" aria-labelledby="group-events-heading">
                <p className="font-semibold text-wanas-coral">لقاءات ومساحات مشتركة</p>
                <h2 id="group-events-heading" className="mt-1 text-2xl font-bold">فعاليات المجموعة</h2>
                {group.isPrivate && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 leading-7 text-wanas-muted">
                    فعاليات المجموعة الخاصة غير متاحة للعرض العام.
                  </p>
                )}
                {!group.isPrivate && eventsLoading && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-5 text-center text-wanas-muted" role="status">
                    جارٍ تحميل الفعاليات…
                  </p>
                )}
                {!group.isPrivate && !eventsLoading && eventsError && (
                  <p className="mt-5 rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">
                    تعذر تحميل فعاليات المجموعة حالياً.
                  </p>
                )}
                {!group.isPrivate && !eventsLoading && !eventsError && events.length === 0 && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 leading-7 text-wanas-muted">
                    لا توجد فعاليات منشورة متاحة لهذه المجموعة حالياً.
                  </p>
                )}
                {!group.isPrivate && !eventsLoading && !eventsError && events.length > 0 && (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {events.map((event) => {
                      const eventDate = new Date(event.startsAt)
                      let formattedDate = 'سيُعلن عن الموعد'

                      if (event.startsAt && !Number.isNaN(eventDate.getTime())) {
                        formattedDate = new Intl.DateTimeFormat('ar-JO', {
                          dateStyle: 'long',
                          timeStyle: 'short',
                        }).format(eventDate)
                      }

                      return (
                        <article key={event.id} className="overflow-hidden rounded-2xl border border-wanas-line bg-[#fffefc]">
                          {event.coverImageUrl && (
                            <img className="h-44 w-full object-cover" src={event.coverImageUrl} alt="" loading="lazy" />
                          )}
                          <div className="p-5">
                            <h3 className="text-lg font-bold">{event.title}</h3>
                            {event.description && (
                              <p className="mt-2 whitespace-pre-line leading-7 text-wanas-muted">{event.description}</p>
                            )}
                            <dl className="mt-4 space-y-2 text-sm text-wanas-muted">
                              <div>
                                <dt className="inline font-semibold text-wanas-plum">التاريخ والوقت: </dt>
                                <dd className="inline">{formattedDate}</dd>
                              </div>
                              {event.locationType && (
                                <div>
                                  <dt className="inline font-semibold text-wanas-plum">نوع المكان: </dt>
                                  <dd className="inline">{locations[event.locationType] || event.locationType}</dd>
                                </div>
                              )}
                              {event.locationDetails && (
                                <div>
                                  <dt className="inline font-semibold text-wanas-plum">الموقع: </dt>
                                  <dd className="inline">{event.locationDetails}</dd>
                                </div>
                              )}
                              {event.host?.name && (
                                <div>
                                  <dt className="inline font-semibold text-wanas-plum">المضيف: </dt>
                                  <dd className="inline">{event.host.name}</dd>
                                </div>
                              )}
                            </dl>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </PublicLayout>
  )
}

export default GroupDetailsPage
