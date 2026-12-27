import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import api from '../../services/axios.js'

const locationLabels = {
  online: 'عبر الإنترنت',
  indoor: 'مكان داخلي',
  outdoor: 'مكان خارجي',
}

function formatDate(value) {
  if (!value) return 'سيُعلن عن الموعد'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'سيُعلن عن الموعد'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function MyEventsPage() {
  const [registrations, setRegistrations] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [registrationToWithdraw, setRegistrationToWithdraw] = useState(null)
  const [withdrawLoading, setWithdrawLoading] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadEvents() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/my-events', { params: { page } })
        if (!isCurrent) return

        setRegistrations(Array.isArray(response.data?.data) ? response.data.data : [])
        setLastPage(response.data?.last_page || 1)
        setTotal(response.data?.total || 0)
      } catch (requestError) {
        if (isCurrent) setError(requestError.response?.data?.message || 'تعذر تحميل فعالياتك حالياً.')
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvents()

    return () => {
      isCurrent = false
    }
  }, [page, retryCount])

  async function withdrawFromEvent() {
    if (!registrationToWithdraw || withdrawLoading) return

    setWithdrawLoading(true)
    setWithdrawError('')
    setSuccessMessage('')

    try {
      await api.delete('/events/' + registrationToWithdraw.id + '/unregister')

      const remainingRegistrations = registrations.filter(
        (registration) => registration.id !== registrationToWithdraw.registrationId,
      )
      setRegistrations(remainingRegistrations)
      setTotal((currentTotal) => Math.max(0, currentTotal - 1))
      setSuccessMessage('تم إلغاء تسجيلك في الفعالية بنجاح.')
      setRegistrationToWithdraw(null)

      if (remainingRegistrations.length === 0 && page > 1) {
        setPage((currentPage) => currentPage - 1)
      }
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setWithdrawError('تعذر العثور على تسجيلك في هذه الفعالية. ربما أُلغي مسبقاً أو لم تعد الفعالية متاحة.')
      } else {
        setWithdrawError(requestError.response?.data?.message || 'تعذر إلغاء التسجيل حالياً.')
      }
    } finally {
      setWithdrawLoading(false)
    }
  }

  return (
    <PublicLayout>
      <main className="min-h-[65vh] bg-wanas-cream px-4 py-10 text-wanas-ink sm:px-6 sm:py-14">
        <div className="mx-auto max-w-5xl">
          <Link className="font-semibold text-wanas-plum hover:text-wanas-coral" to="/events">← استكشف الفعاليات</Link>
          <header className="mt-6">
            <p className="font-semibold text-wanas-coral">لقاءاتك ومساحات التواصل</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum sm:text-4xl">فعالياتي</h1>
            <p className="mt-3 leading-8 text-wanas-muted">الفعاليات التي سجلت فيها، مع تفاصيل موعدها ومكانها.</p>
          </header>

          {loading && <p className="mt-8 rounded-2xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل فعالياتك…</p>}
          {!loading && error && (
            <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-white p-6 text-[#8F433C]" role="alert">
              <p>{error}</p>
              <button className="mt-4 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
            </section>
          )}
          {!loading && !error && registrations.length === 0 && <p className="mt-8 rounded-2xl bg-white p-8 text-center leading-7 text-wanas-muted">لم تسجل في أي فعالية متاحة حالياً.</p>}
          {successMessage && <p className="mt-6 rounded-xl bg-[#EEF3ED] p-4 leading-7 text-[#49654F]" role="status">{successMessage}</p>}

          {!loading && !error && registrations.length > 0 && (
            <>
              <p className="mt-6 text-sm text-wanas-muted">لديك {total} فعالية مسجل فيها</p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {registrations.map((registration) => {
                  const event = registration.event
                  if (!event) return null

                  const organizer = event.group?.title || event.host?.name
                  const location = event.locationDetails || locationLabels[event.locationType] || 'سيُعلن عن المكان'

                  return (
                    <article key={registration.id} className="overflow-hidden rounded-2xl border border-wanas-line bg-white">
                      <Link to={`/events/${event.id}`} className="block text-inherit no-underline">
                        {event.coverImageUrl && <img className="h-44 w-full bg-wanas-cream object-cover" src={event.coverImageUrl} alt="" loading="lazy" />}
                        <div className="p-5">
                          <span className="rounded-full bg-[#EEF3ED] px-3 py-1 text-sm font-bold text-[#49654F]">مسجل</span>
                          <h2 className="mt-3 text-xl font-bold text-wanas-plum">{event.title}</h2>
                          {event.description && <p className="mt-2 line-clamp-3 leading-7 text-wanas-muted">{event.description}</p>}
                          <dl className="mt-4 space-y-2 text-sm text-wanas-muted">
                            <div><dt className="inline font-semibold text-wanas-plum">التاريخ والوقت: </dt><dd className="inline">{formatDate(event.startsAt)}</dd></div>
                            <div><dt className="inline font-semibold text-wanas-plum">المكان: </dt><dd className="inline">{location}</dd></div>
                            {event.locationType && <div><dt className="inline font-semibold text-wanas-plum">نوع الفعالية: </dt><dd className="inline">{locationLabels[event.locationType] || event.locationType}</dd></div>}
                            {organizer && <div><dt className="inline font-semibold text-wanas-plum">الجهة المنظمة: </dt><dd className="inline">{organizer}</dd></div>}
                            {registration.joinedAt && <div><dt className="inline font-semibold text-wanas-plum">تاريخ التسجيل: </dt><dd className="inline">{formatDate(registration.joinedAt)}</dd></div>}
                          </dl>
                          <span className="mt-5 flex items-center justify-between border-t border-wanas-line pt-3 font-bold text-wanas-plum">عرض التفاصيل <span aria-hidden="true">←</span></span>
                        </div>
                      </Link>
                      <div className="px-5 pb-5">
                        <button
                          className="rounded-xl border border-[#B85C52] px-4 py-2.5 font-bold text-[#8F433C] hover:bg-[#FFF4F1] disabled:cursor-not-allowed disabled:opacity-60"
                          type="button"
                          disabled={withdrawLoading}
                          onClick={() => {
                            setWithdrawError('')
                            setRegistrationToWithdraw({ id: event.id, registrationId: registration.id, title: event.title })
                          }}
                        >
                          إلغاء التسجيل
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>

              {lastPage > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات الفعاليات المسجل فيها">
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
                  <span className="text-sm text-wanas-muted">صفحة {page} من {lastPage}</span>
                  <button className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={page >= lastPage || loading} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
                </nav>
              )}
            </>
          )}
        </div>
      </main>
      {registrationToWithdraw && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A28]/55 p-4" role="presentation" onMouseDown={(clickEvent) => { if (clickEvent.target === clickEvent.currentTarget && !withdrawLoading) setRegistrationToWithdraw(null) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="withdraw-event-title" aria-describedby="withdraw-event-description">
            <h2 id="withdraw-event-title" className="text-xl font-bold text-wanas-plum">تأكيد إلغاء التسجيل</h2>
            <p id="withdraw-event-description" className="mt-3 leading-7 text-wanas-muted">هل تريد إلغاء تسجيلك في «{registrationToWithdraw.title}»؟ سيُلغى تسجيل حسابك فقط، ولن تُحذف الفعالية.</p>
            {withdrawError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">{withdrawError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-wanas-beige px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={withdrawLoading} onClick={() => setRegistrationToWithdraw(null)}>العودة</button>
              <button className="flex-1 rounded-xl bg-[#8F433C] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={withdrawLoading} onClick={withdrawFromEvent}>{withdrawLoading ? 'جارٍ إلغاء التسجيل…' : 'تأكيد الإلغاء'}</button>
            </div>
          </section>
        </div>
      )}
    </PublicLayout>
  )
}

export default MyEventsPage
