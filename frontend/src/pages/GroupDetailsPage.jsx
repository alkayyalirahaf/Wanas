import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import JoinEventDialog from '../components/events/JoinEventDialog.jsx'
import ReportButton from '../components/reports/ReportButton.jsx'
import ReviewCard from '../components/reviews/ReviewCard.jsx'
import ReviewForm from '../components/reviews/ReviewForm.jsx'
import ReviewList from '../components/reviews/ReviewList.jsx'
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

const groupReviewReasons = {
  'Sign in to submit a review.': 'سجّل الدخول لإضافة تقييم.',
  'You cannot review your own group.': 'لا يمكنك تقييم مجموعتك الخاصة.',
  'You must be an active member to review this group.': 'يمكن لأعضاء المجموعة الحاليين فقط إضافة تقييم.',
  'You already have a review for this group.': 'سبق أن قيّمت هذه المجموعة.',
}

function GroupReviewsSection({ groupId, isAuthenticated, userId, authInitialized, membershipStatus, membershipRevision, returnPath }) {
  const [revision, setRevision] = useState(0)
  const [publicRevision, setPublicRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [formMode, setFormMode] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const canLoadOwnReview = authInitialized && isAuthenticated && userId != null
  const requestKey = JSON.stringify([groupId, userId, membershipStatus, membershipRevision, revision])
  const current = result?.key === requestKey ? result : null
  const ownReview = current?.ownReview
  const eligibility = current?.eligibility
  const loading = canLoadOwnReview && current === null

  useEffect(() => {
    if (!canLoadOwnReview) return
    let isCurrent = true

    async function loadOwnReview() {
      try {
        // Authorization comes from the detail API, not from client membership rules.
        const detail = await api.get(`/groups/${groupId}`)
        if (!isCurrent) return
        const reviewEligibility = detail.data?.data?.reviewEligibility
        if (!reviewEligibility) throw new Error('Review eligibility unavailable')

        let review = null
        if (reviewEligibility.hasReviewed) {
          // Public group cards intentionally lack reviewer IDs. Use the
          // authenticated author's list instead of guessing ownership.
          let page = 1
          let lastPage = 1
          do {
            const response = await api.get('/my-reviews', { params: { page, per_page: 50 } })
            if (!isCurrent) return
            const paginator = response.data?.data
            const rows = Array.isArray(paginator?.data) ? paginator.data : []
            review = rows.find((item) => item.reviewable_type === 'group' && String(item.reviewable_id) === String(groupId)) || null
            lastPage = Math.max(1, Number(paginator?.last_page) || 1)
            page += 1
          } while (!review && page <= lastPage)

          if (!review) throw new Error('Current review unavailable')
        }

        if (isCurrent) setResult({ key: requestKey, eligibility: reviewEligibility, ownReview: review })
      } catch {
        if (isCurrent) setResult({ key: requestKey, error: true })
      }
    }

    loadOwnReview()
    return () => { isCurrent = false }
  }, [canLoadOwnReview, groupId, requestKey])

  function refreshReviews() {
    setRevision((value) => value + 1)
    setPublicRevision((value) => value + 1)
  }

  async function saveReview(values) {
    setActionError('')
    setActionMessage('')
    if (formMode === 'edit' && ownReview) {
      await api.patch(`/reviews/${ownReview.id}`, values)
      setActionMessage('تم تعديل تقييمك بنجاح.')
    } else if (formMode === 'create' && eligibility?.canReview === true) {
      await api.post(`/groups/${groupId}/reviews`, values)
      setActionMessage('تم نشر تقييمك بنجاح.')
    } else {
      throw new Error('Review action unavailable')
    }

    setFormMode(null)
    refreshReviews()
  }

  async function deleteReview() {
    if (!ownReview || deleting) return
    setDeleting(true)
    setActionError('')
    setActionMessage('')
    try {
      await api.delete(`/reviews/${ownReview.id}`)
      setConfirmDelete(false)
      setFormMode(null)
      setActionMessage('تم حذف تقييمك بنجاح.')
      refreshReviews()
    } catch {
      setActionError('تعذر حذف التقييم. حاول مرة أخرى.')
    } finally {
      setDeleting(false)
    }
  }

  function openForm(mode) {
    setActionMessage('')
    setActionError('')
    setConfirmDelete(false)
    setFormMode(mode)
  }

  return (
    <ReviewList endpoint={`/groups/${groupId}/reviews`} title="تقييمات المجموعة" showReviewer refreshKey={publicRevision} allowReporting reportOwnership={{
      ready: canLoadOwnReview && !loading && !current?.error && Boolean(eligibility),
      ownIds: ownReview ? [ownReview.id] : [],
    }}>
      {authInitialized && !isAuthenticated && (
        <p className="rounded-xl bg-wanas-cream p-4 leading-7 text-wanas-muted">
          <Link to="/login" state={{ from: { pathname: returnPath } }} className="font-bold text-wanas-plum underline">سجّل الدخول</Link> لإضافة تقييم أو إدارة تقييمك.
        </p>
      )}
      {loading && <p className="text-sm text-wanas-muted" role="status">جارٍ التحقق من حالة تقييمك...</p>}
      {canLoadOwnReview && current?.error && (
        <div className="rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">
          <p>تعذر تحميل حالة تقييمك.</p>
          <button className="mt-2 font-bold underline" type="button" onClick={() => setRevision((value) => value + 1)}>إعادة المحاولة</button>
        </div>
      )}
      {actionMessage && <p className="mb-3 rounded-xl bg-[#eef3ed] p-3 font-semibold text-[#49654f]" role="status">{actionMessage}</p>}
      {actionError && <p className="mb-3 rounded-xl bg-[#fff4f1] p-3 text-[#8f433c]" role="alert">{actionError}</p>}

      {canLoadOwnReview && !loading && !current?.error && eligibility && (
        <>
          {ownReview && (
            <div className="space-y-3 rounded-2xl border border-wanas-line bg-wanas-cream p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">تقييمك</h3>
                {ownReview.isHidden && <span className="rounded-full bg-[#fff4f1] px-3 py-1 text-sm font-semibold text-[#8f433c]">مخفي من الإدارة</span>}
              </div>
              <ReviewCard review={ownReview} />
              {formMode === 'edit' ? (
                <ReviewForm key={ownReview.id} review={ownReview} onSubmit={saveReview} onCancel={() => setFormMode(null)} />
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button className="rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold" type="button" onClick={() => openForm('edit')} disabled={deleting}>تعديل التقييم</button>
                  <button className="rounded-xl border border-[#e6b9b2] bg-white px-4 py-2 font-semibold text-[#8f433c]" type="button" onClick={() => { setConfirmDelete(true); setActionError('') }} disabled={deleting}>حذف التقييم</button>
                </div>
              )}
              {confirmDelete && (
                <div className="rounded-xl border border-[#e6b9b2] bg-white p-4">
                  <p className="font-semibold">هل أنت متأكد من حذف تقييمك؟</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="rounded-xl bg-[#8f433c] px-4 py-2 font-semibold text-white disabled:opacity-60" type="button" onClick={deleteReview} disabled={deleting}>{deleting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}</button>
                    <button className="rounded-xl border border-wanas-line px-4 py-2 font-semibold disabled:opacity-60" type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>إلغاء</button>
                  </div>
                </div>
              )}
            </div>
          )}
          {!ownReview && eligibility.canReview === true && (
            formMode === 'create'
              ? <ReviewForm onSubmit={saveReview} onCancel={() => setFormMode(null)} />
              : <button className="rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep" type="button" onClick={() => openForm('create')}>أضف تقييمك</button>
          )}
          {!ownReview && eligibility.canReview !== true && eligibility.reason && (
            <p className="rounded-xl bg-wanas-cream p-4 leading-7 text-wanas-muted">{groupReviewReasons[eligibility.reason] || eligibility.reason}</p>
          )}
        </>
      )}
    </ReviewList>
  )
}

function GroupDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const user = useSelector((state) => state.auth.user)
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const authInitialized = useSelector((state) => state.auth.initialized)
  const [group, setGroup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsError, setEventsError] = useState(false)
  const [membership, setMembership] = useState(null)
  const [reviewMembershipRevision, setReviewMembershipRevision] = useState(0)
  const [membershipLoading, setMembershipLoading] = useState(false)
  const [membershipError, setMembershipError] = useState(false)
  const [showJoinForm, setShowJoinForm] = useState(false)
  const [reason, setReason] = useState('')
  const [expectations, setExpectations] = useState('')
  const [privacyAgreement, setPrivacyAgreement] = useState(false)
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [joinMessage, setJoinMessage] = useState('')
  const [leaveLoading, setLeaveLoading] = useState(false)
  const [leaveError, setLeaveError] = useState('')
  const leaveDialog = useRef(null)
  const [eventJoining, setEventJoining] = useState(null)
  const [eventToJoin, setEventToJoin] = useState(null)
  const [eventJoinError, setEventJoinError] = useState('')

  const isMember = isAuthenticated && user?.role === 'member'
  const canCheckMembership = isMember || (isAuthenticated && user?.role === 'facilitator')
  const isOwner = isAuthenticated && String(group?.ownerId) === String(user?.id)
  const canReportGroup = authInitialized && isAuthenticated && user?.id != null && user?.status !== 'Blocked' && !isOwner

  async function leaveGroup() {
    setLeaveLoading(true)
    setLeaveError('')
    try {
      await api.patch(`/groups/${group.id}/leave`)
      leaveDialog.current?.close()
      setMembership({ status: 'Left' })
      setReviewMembershipRevision((value) => value + 1)
      setJoinMessage('غادرت المجموعة بنجاح.')
    } catch (requestError) {
      setLeaveError(requestError.response?.data?.message || 'تعذر مغادرة المجموعة حالياً.')
    } finally {
      setLeaveLoading(false)
    }
  }

  async function joinEvent(eventId) {
    if (eventJoining !== null) return
    setEventJoining(eventId)
    setEventJoinError('')
    try {
      await api.post(`/events/${eventId}/register`)
      setEvents((current) => current.map((event) => event.id === eventId ? { ...event, isRegistered: true, attendees_count: Number(event.attendees_count || 0) + 1 } : event))
      setEventToJoin(null)
    } catch (requestError) {
      const message = requestError.response?.data?.message || ''
      if (requestError.response?.status === 409 && message.toLowerCase().includes('already registered')) {
        setEvents((current) => current.map((event) => event.id === eventId ? { ...event, isRegistered: true } : event))
        setEventToJoin(null)
      } else {
        setEventJoinError('تعذر الانضمام للفعالية. قد تكون المقاعد مكتملة، حاول تحديث الصفحة.')
      }
    } finally {
      setEventJoining(null)
    }
  }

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

  async function fetchMembership() {
    if (!group || !canCheckMembership) return

    setMembershipLoading(true)
    setMembershipError(false)
    try {
      const response = await api.get(`/groups/${group.id}/membership`)
      setMembership(response.data?.data || null)
    } catch {
      setMembershipError(true)
    } finally {
      setMembershipLoading(false)
    }
  }

  useEffect(() => {
    if (!group || !canCheckMembership) return

    let isCurrent = true
    async function loadMembership() {
      setMembershipLoading(true)
      setMembershipError(false)
      try {
        const response = await api.get(`/groups/${group.id}/membership`)
        if (isCurrent) setMembership(response.data?.data || null)
      } catch {
        if (isCurrent) setMembershipError(true)
      } finally {
        if (isCurrent) setMembershipLoading(false)
      }
    }

    loadMembership()
    return () => {
      isCurrent = false
    }
  }, [group, canCheckMembership])

  async function submitJoinRequest(event) {
    event.preventDefault()
    setJoinError('')
    setFieldErrors({})

    if (!reason.trim() || !expectations.trim() || !privacyAgreement) {
      setJoinError('يرجى تعبئة جميع الحقول المطلوبة والموافقة على إرشادات الخصوصية.')
      return
    }

    setJoinLoading(true)
    try {
      const response = await api.post(`/groups/${group.id}/join`, {
        reason: reason.trim(),
        expectations: expectations.trim(),
        privacyAgreement,
      })
      setJoinMessage(response.data?.message || 'تم إرسال طلبك بنجاح.')
      setShowJoinForm(false)
      setReviewMembershipRevision((value) => value + 1)
      await fetchMembership()
    } catch (requestError) {
      if (requestError.response?.status === 422) {
        setFieldErrors(requestError.response.data?.errors || {})
        setJoinError('يرجى مراجعة البيانات المدخلة.')
      } else if (requestError.response?.status === 409) {
        setJoinError('لديك عضوية نشطة أو طلب انضمام قيد المراجعة لهذه المجموعة.')
        await fetchMembership()
      } else {
        setJoinError('تعذر إرسال طلب الانضمام. حاول مرة أخرى.')
      }
    } finally {
      setJoinLoading(false)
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

      if (!group || (group.isPrivate && !isOwner && membership?.status !== 'Active')) {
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
  }, [group, isOwner, membership?.status, user?.id])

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
                    {canReportGroup && (
                      <div className="mt-3">
                        <ReportButton targetType="group" targetId={group.id} targetLabel="المجموعة" />
                      </div>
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
                        {canReportGroup && group.owner.role === 'facilitator' && group.owner.id != null && String(group.owner.id) !== String(user.id) && (
                          <div className="mt-2">
                            <ReportButton targetType="user" targetId={group.owner.id} targetLabel="الميسّر" />
                          </div>
                        )}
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
                {!isAuthenticated && (
                  <>
                    <button className="mt-5 w-full rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep sm:w-auto" type="button" onClick={handleJoinClick}>
                      طلب الانضمام
                    </button>
                    <p className="mt-2 text-sm text-wanas-muted">سجّل الدخول للمتابعة إلى طلب الانضمام.</p>
                  </>
                )}
                {isOwner && user?.role === 'facilitator' && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 text-wanas-muted">أنت الميسّر المسؤول عن المجموعة. <Link className="font-bold text-wanas-plum underline" to={`/facilitator/groups/${group.id}`}>إدارة المجموعة وأرشفتها</Link></p>
                )}
                {canCheckMembership && !isOwner && !membershipLoading && !membershipError && membership?.status === 'Active' && (
                  <button className="mt-4 rounded-xl border border-wanas-line bg-white px-5 py-3 font-semibold text-wanas-plum disabled:opacity-60" type="button" onClick={() => { setLeaveError(''); leaveDialog.current?.showModal() }} disabled={leaveLoading}>
                    {leaveLoading ? 'جارٍ المغادرة…' : 'مغادرة المجموعة'}
                  </button>
                )}
                {joinMessage && !showJoinForm && <p className="mt-4 text-sm font-semibold text-[#49654f]" role="status">{joinMessage}</p>}
                {isAuthenticated && !isMember && !isOwner && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 text-wanas-muted">طلب الانضمام متاح للأعضاء فقط.</p>
                )}
                {isMember && membershipLoading && <p className="mt-5 text-wanas-muted" role="status">جارٍ التحقق من حالة عضويتك…</p>}
                {isMember && membershipError && (
                  <div className="mt-5" role="alert">
                    <p className="text-[#8f433c]">تعذر التحقق من حالة العضوية.</p>
                    <button className="mt-2 font-bold text-wanas-plum underline" type="button" onClick={fetchMembership}>إعادة المحاولة</button>
                  </div>
                )}
                {isMember && !membershipLoading && !membershipError && membership?.status === 'Pending' && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 font-semibold text-wanas-plum">طلبك قيد المراجعة.</p>
                )}
                {isMember && !membershipLoading && !membershipError && membership?.status !== 'Active' && membership?.status !== 'Pending' && (
                  <>
                    {!showJoinForm && <button className="mt-5 w-full rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep sm:w-auto" type="button" onClick={() => { setShowJoinForm(true); setJoinMessage('') }}>طلب الانضمام</button>}
                    {showJoinForm && (
                      <form className="mt-5 grid max-w-2xl gap-4" onSubmit={submitJoinRequest}>
                        <label className="grid gap-2 font-semibold">ما سبب رغبتك بالانضمام؟
                          <textarea className="min-h-24 rounded-xl border border-wanas-line px-4 py-3 font-normal" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} required />
                          {fieldErrors.reason && <span className="text-sm text-[#8f433c]">{fieldErrors.reason[0]}</span>}
                        </label>
                        <label className="grid gap-2 font-semibold">ماذا تتوقع أن تستفيد من المجموعة؟
                          <textarea className="min-h-24 rounded-xl border border-wanas-line px-4 py-3 font-normal" value={expectations} onChange={(event) => setExpectations(event.target.value)} maxLength={1000} required />
                          {fieldErrors.expectations && <span className="text-sm text-[#8f433c]">{fieldErrors.expectations[0]}</span>}
                        </label>
                        <label className="flex items-start gap-3 leading-7">
                          <input className="mt-2 size-4 accent-wanas-plum" type="checkbox" checked={privacyAgreement} onChange={(event) => setPrivacyAgreement(event.target.checked)} required />
                          <span>أوافق على احترام خصوصية الأعضاء وإرشادات المجموعة.</span>
                        </label>
                        {joinError && <p className="text-sm text-[#8f433c]" role="alert">{joinError}</p>}
                        <div className="flex flex-wrap gap-3">
                          <button className="rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white disabled:opacity-60" type="submit" disabled={joinLoading}>{joinLoading ? 'جارٍ إرسال الطلب…' : 'إرسال طلب الانضمام'}</button>
                          <button className="rounded-xl border border-wanas-line px-5 py-3 font-semibold" type="button" disabled={joinLoading} onClick={() => setShowJoinForm(false)}>إلغاء</button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </section>

              <div className="mt-6">
                <GroupReviewsSection
                  key={`${group.id}:${isAuthenticated ? user?.id : 'guest'}`}
                  groupId={group.id}
                  isAuthenticated={isAuthenticated}
                  userId={user?.id}
                  authInitialized={authInitialized}
                  membershipStatus={membership?.status}
                  membershipRevision={reviewMembershipRevision}
                  returnPath={location.pathname}
                />
              </div>

              <section className="mt-6 rounded-3xl border border-wanas-line bg-white p-5 sm:p-8" aria-labelledby="group-events-heading">
                <p className="font-semibold text-wanas-coral">لقاءات ومساحات مشتركة</p>
                <h2 id="group-events-heading" className="mt-1 text-2xl font-bold">فعاليات المجموعة</h2>
                {group.isPrivate && !isOwner && membership?.status !== 'Active' && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 leading-7 text-wanas-muted">
                    فعاليات المجموعة الخاصة غير متاحة للعرض العام.
                  </p>
                )}
                {eventsLoading && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-5 text-center text-wanas-muted" role="status">
                    جارٍ تحميل الفعاليات…
                  </p>
                )}
                {(!group.isPrivate || isOwner || membership?.status === 'Active') && !eventsLoading && eventsError && (
                  <p className="mt-5 rounded-xl bg-[#fff4f1] p-4 text-[#8f433c]" role="alert">
                    تعذر تحميل فعاليات المجموعة حالياً.
                  </p>
                )}
                {(!group.isPrivate || isOwner || membership?.status === 'Active') && !eventsLoading && !eventsError && events.length === 0 && (
                  <p className="mt-5 rounded-xl bg-[#f8f5f1] p-4 leading-7 text-wanas-muted">
                    لا توجد فعاليات منشورة متاحة لهذه المجموعة حالياً.
                  </p>
                )}
                {(!group.isPrivate || isOwner || membership?.status === 'Active') && !eventsLoading && !eventsError && events.length > 0 && (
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
                              <div><dt className="inline font-semibold text-wanas-plum">المجموعة: </dt><dd className="inline">{group.title}</dd></div>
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
                            {isAuthenticated && event.isRegistered === true && <p className="mt-4 font-semibold text-[#49654f]" role="status">أنت مسجل في هذه الفعالية</p>}
                            {isAuthenticated && (!group.isPrivate || membership?.status === 'Active') && event.isRegistered === false && (event.capacity == null || Number(event.attendees_count) < Number(event.capacity)) && (
                              <button className="mt-4 rounded-xl bg-wanas-plum px-5 py-3 font-semibold text-white hover:bg-wanas-plum-deep disabled:opacity-60" type="button" disabled={eventJoining !== null} onClick={() => { setEventJoinError(''); setEventToJoin(event) }}>
                                {eventJoining === event.id ? 'جارٍ الانضمام…' : 'انضمام للفعالية'}
                              </button>
                            )}
                            {isAuthenticated && event.isRegistered === false && event.capacity != null && Number(event.attendees_count) >= Number(event.capacity) && <p className="mt-4 text-wanas-muted">اكتملت المقاعد</p>}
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
      {eventToJoin && <JoinEventDialog eventTitle={eventToJoin.title} loading={eventJoining !== null} error={eventJoinError} onCancel={() => { setEventToJoin(null); setEventJoinError('') }} onConfirm={() => joinEvent(eventToJoin.id)} />}
      <dialog ref={leaveDialog} className="fixed inset-0 m-auto w-[min(90vw,28rem)] rounded-3xl border border-wanas-line bg-white p-6 text-wanas-plum shadow-2xl backdrop:bg-[#241a28]/55" aria-labelledby="leave-group-title" aria-describedby="leave-group-description">
        <h2 id="leave-group-title" className="text-xl font-bold">تأكيد مغادرة المجموعة</h2>
        <p id="leave-group-description" className="mt-3 leading-7 text-wanas-muted">أنت على وشك مغادرة المجموعة. يمكنك طلب الانضمام مجدداً لاحقاً.</p>
        {leaveError && <p className="mt-3 text-[#8f433c]" role="alert">{leaveError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
          <button className="rounded-xl border border-wanas-line px-5 py-3 font-bold" type="button" disabled={leaveLoading} onClick={() => leaveDialog.current?.close()}>إلغاء</button>
          <button className="rounded-xl bg-[#8f433c] px-5 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={leaveLoading} onClick={leaveGroup}>{leaveLoading ? 'جارٍ المغادرة…' : 'تأكيد المغادرة'}</button>
        </div>
      </dialog>
    </PublicLayout>
  )
}

export default GroupDetailsPage
