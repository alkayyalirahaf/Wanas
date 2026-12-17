import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const topicLabels = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

function statusMessage(status) {
  if (status === 'Pending') return 'طلبك قيد المراجعة. سنحدّث حالته عند صدور القرار.'
  if (status === 'Active') return 'أنت عضو في هذه المجموعة. يسعدنا وجودك معنا.'
  if (status === 'Rejected') return 'رُفض طلبك السابق، ويمكنك إرسال طلب جديد.'
  if (status === 'Left') return 'غادرت هذه المجموعة سابقاً، ويمكنك طلب الانضمام مجدداً.'
  return ''
}

function validationMessage(field, message) {
  const lowered = message.toLowerCase()
  const label = field === 'reason' ? 'سبب الانضمام' : field === 'expectations' ? 'توقعاتك من المجموعة' : 'الموافقة على الخصوصية'
  if (lowered.includes('required')) return `${label} مطلوب.`
  if (lowered.includes('accepted')) return 'يرجى الموافقة على احترام الخصوصية.'
  if (lowered.includes('maximum') || lowered.includes('greater than')) return `${label}: الحد الأقصى ١٠٠٠ حرف.`
  return `يرجى مراجعة ${label}.`
}

function getJoinValidationErrors(errors = {}) {
  const result = {}
  Object.entries(errors).forEach(([field, messages]) => {
    result[field] = validationMessage(field, messages[0] || '')
  })
  return result
}

export default function GroupDetailsPage() {
  const { id } = useParams()
  const { isAuthenticated, token, user } = useAuth()
  const [group, setGroup] = useState(null)
  const [groupLoading, setGroupLoading] = useState(true)
  const [groupError, setGroupError] = useState('')
  const [groupNotFound, setGroupNotFound] = useState(false)
  const [membership, setMembership] = useState(null)
  const [membershipLoading, setMembershipLoading] = useState(isAuthenticated)
  const [membershipError, setMembershipError] = useState('')
  const [membershipReloadKey, setMembershipReloadKey] = useState(0)
  const [reason, setReason] = useState('')
  const [expectations, setExpectations] = useState('')
  const [privacyAgreement, setPrivacyAgreement] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState('')
  const [joinLoading, setJoinLoading] = useState(false)
  const [events, setEvents] = useState({ items: [], loading: true, error: '' })
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [leaveLoading, setLeaveLoading] = useState(false)
  const [leaveMessage, setLeaveMessage] = useState('')
  const [leaveError, setLeaveError] = useState('')

  useEffect(() => {
    let isCurrent = true

    axiosInstance.get(`/groups/${id}/events`)
      .then((response) => {
        if (isCurrent) setEvents({ items: Array.isArray(response.data?.data) ? response.data.data : [], loading: false, error: '' })
      })
      .catch((error) => {
        if (!isCurrent) return
        if (error.response?.status === 404) {
          setEvents({ items: [], loading: false, error: '' })
        } else {
          setEvents({ items: [], loading: false, error: getApiError(error) })
        }
      })

    return () => { isCurrent = false }
  }, [id, token])

  useEffect(() => {
    let isCurrent = true

    async function loadGroup() {
      setGroupLoading(true)
      setGroupError('')
      setGroupNotFound(false)
      setGroup(null)
      try {
        const response = await axiosInstance.get(`/groups/${id}`)
        if (!isCurrent) return
        setGroup(response.data?.data || null)
        if (!response.data?.data) setGroupError('تعذر تحميل تفاصيل هذه المجموعة.')
      } catch (error) {
        if (!isCurrent) return
        setGroupNotFound(error.response?.status === 404)
        setGroupError(getApiError(error))
      } finally {
        if (isCurrent) setGroupLoading(false)
      }
    }

    loadGroup()
    return () => { isCurrent = false }
  }, [id, token])

  useEffect(() => {
    let isCurrent = true

    async function loadMembership() {
      if (!isAuthenticated) {
        setMembership(null)
        setMembershipError('')
        setMembershipLoading(false)
        return
      }

      setMembershipLoading(true)
      setMembershipError('')
      try {
        const response = await axiosInstance.get(`/groups/${id}/membership`)
        if (isCurrent) setMembership(response.data?.data || null)
      } catch (error) {
        if (isCurrent) setMembershipError(getApiError(error))
      } finally {
        if (isCurrent) setMembershipLoading(false)
      }
    }

    loadMembership()
    return () => { isCurrent = false }
  }, [id, isAuthenticated, token, membershipReloadKey])

  function validateJoinForm() {
    const nextErrors = {}
    if (!reason.trim()) nextErrors.reason = 'يرجى توضيح سبب رغبتك في الانضمام.'
    else if (reason.trim().length > 1000) nextErrors.reason = 'يجب ألا يتجاوز النص ١٠٠٠ حرف.'
    if (!expectations.trim()) nextErrors.expectations = 'يرجى توضيح ما تتوقعه من المجموعة.'
    else if (expectations.trim().length > 1000) nextErrors.expectations = 'يجب ألا يتجاوز النص ١٠٠٠ حرف.'
    if (!privacyAgreement) nextErrors.privacyAgreement = 'يرجى الموافقة على احترام الخصوصية.'
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitJoinRequest(event) {
    event.preventDefault()
    if (!isAuthenticated || joinLoading || !validateJoinForm()) return

    setJoinLoading(true)
    setJoinError('')
    setJoinSuccess('')
    try {
      const response = await axiosInstance.post(`/groups/${id}/join`, {
        reason: reason.trim(),
        expectations: expectations.trim(),
        privacyAgreement,
      })
      const newMembership = response.data?.membership || null
      setMembership(newMembership)
      setJoinSuccess(newMembership?.status === 'Pending'
        ? 'تم إرسال طلبك بنجاح، وسيبقى قيد المراجعة.'
        : newMembership?.status === 'Active'
          ? 'تم انضمامك إلى المجموعة بنجاح.'
          : response.data?.message || 'تم استلام طلبك بنجاح.')
      setReason('')
      setExpectations('')
      setPrivacyAgreement(false)
    } catch (error) {
      if (error.response?.status === 409) {
        setJoinError('لديك عضوية نشطة أو طلب انضمام قيد المراجعة لهذه المجموعة.')
        setMembershipReloadKey((current) => current + 1)
      } else if (error.response?.data?.errors) {
        setFieldErrors(getJoinValidationErrors(error.response.data.errors))
      } else {
        setJoinError(getApiError(error))
      }
    } finally {
      setJoinLoading(false)
    }
  }

  async function confirmLeaveGroup() {
    if (leaveLoading) return
    setLeaveLoading(true)
    setLeaveError('')
    setLeaveMessage('')
    try {
      const response = await axiosInstance.patch(`/groups/${id}/leave`)
      setMembership((current) => current ? { ...current, status: 'Left' } : current)
      setGroup((current) => current && current.active_members_count !== undefined
        ? { ...current, active_members_count: Math.max(0, current.active_members_count - 1) }
        : current)
      setLeaveMessage(response.data?.message === 'You have left the group successfully.'
        ? 'غادرت المجموعة بنجاح. يمكنك طلب الانضمام مجدداً.'
        : 'تم تحديث عضويتك. يمكنك طلب الانضمام مجدداً.')
      setLeaveDialogOpen(false)
    } catch (error) {
      setLeaveError(error.response?.status === 404
        ? 'لم نعثر على عضوية نشطة لهذه المجموعة.'
        : getApiError(error))
    } finally {
      setLeaveLoading(false)
    }
  }

  const membershipStatus = membership?.status
  const canViewGroupEvents = group && (!group.isPrivate || (isAuthenticated && (
    membershipStatus === 'Active' || Number(group.owner?.id) === Number(user?.id)
  )))
  const canShowJoinForm = isAuthenticated && !membershipError && !membershipLoading
    && (!membershipStatus || membershipStatus === 'Rejected' || membershipStatus === 'Left')
  const privateAccessStatus = groupNotFound && membership && ['Pending', 'Rejected', 'Left'].includes(membershipStatus)

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#49324F]" dir="rtl" lang="ar">
      <Navbar />
      <main className="mx-auto min-h-[60vh] w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link className="inline-flex items-center gap-2 font-bold text-[#805F7D] hover:text-[#49324F]" to="/groups"><span aria-hidden="true">→</span> العودة إلى المجموعات</Link>

        {(groupLoading || membershipLoading) && (
          <div className="mt-8 rounded-2xl border border-[#E9DCCB] bg-white px-5 py-12 text-center text-[#645D65]" role="status">جارٍ تحميل تفاصيل المجموعة…</div>
        )}

        {!groupLoading && !membershipLoading && group && (
          <>
            <section className="mt-7 overflow-hidden rounded-3xl border border-[#E9DCCB] bg-white shadow-sm">
              <div className="flex min-h-48 items-center justify-center bg-gradient-to-br from-[#F3EDE5] to-[#E9DCCB] sm:min-h-64">
                {group.coverImageUrl
                  ? <img className="h-48 w-full object-cover sm:h-64" src={group.coverImageUrl} alt="" />
                  : <span className="flex h-24 w-24 items-center justify-center rounded-full border border-white/70 bg-white/70 text-5xl font-bold text-[#9B718C]" aria-hidden="true">و</span>}
              </div>
              <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:p-10">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#F5EBE5] px-3 py-1 text-sm font-bold text-[#8F554D]">{topicLabels[group.topic] || group.topic || 'مجتمع دعم'}</span>
                    <span className="rounded-full bg-[#EEF3ED] px-3 py-1 text-sm font-semibold text-[#49654F]">{group.isPrivate ? 'مجموعة خاصة' : 'مجموعة عامة'}</span>
                  </div>
                  <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">{group.title}</h1>
                  {group.description && <p className="mt-5 whitespace-pre-line text-base leading-8 text-[#645D65]">{group.description}</p>}
                </div>

                <aside className="space-y-4 rounded-2xl bg-[#F8F5F1] p-5">
                  {group.active_members_count !== undefined && group.active_members_count !== null && (
                    <div>
                      <p className="text-sm text-[#766D75]">الأعضاء النشطون</p>
                      <p className="mt-1 text-2xl font-bold">{group.active_members_count}</p>
                    </div>
                  )}
                  {group.owner && (
                    <div className="border-t border-[#E9DCCB] pt-4">
                      <p className="text-sm text-[#766D75]">ميسّر المجموعة</p>
                      <div className="mt-2 flex items-center gap-3">
                        {group.owner.profileImageUrl && <img className="h-11 w-11 rounded-full object-cover" src={group.owner.profileImageUrl} alt="" />}
                        <div>
                          <p className="font-bold">{group.owner.name}</p>
                          {group.owner.role && <p className="mt-0.5 text-sm text-[#766D75]">{group.owner.role === 'facilitator' ? 'ميسّر' : 'منظّم المجموعة'}</p>}
                        </div>
                      </div>
                    </div>
                  )}
                </aside>
              </div>
            </section>

            <section className="mt-6 rounded-3xl border border-[#E9DCCB] bg-white p-5 sm:p-8">
              <h2 className="text-2xl font-bold">مساحة للتواصل والدعم</h2>
              <p className="mt-2 leading-7 text-[#645D65]">اتخذ خطوتك بالوتيرة التي تناسبك. نحرص على الاحترام والخصوصية بين أعضاء ونس.</p>

              {membershipError && isAuthenticated && (
                <div className="mt-5 rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">
                  <p>تعذر التحقق من حالة عضويتك، لذلك لن نعرض نموذج الانضمام الآن.</p>
                  <button className="mt-3 rounded-lg border border-[#B86D62] px-4 py-2 font-bold" type="button" onClick={() => setMembershipReloadKey((current) => current + 1)}>إعادة المحاولة</button>
                </div>
              )}

              {membershipStatus && (
                <div className={`mt-5 rounded-xl p-4 leading-7 ${membershipStatus === 'Rejected' ? 'border border-[#E6B9B2] bg-[#FFF4F1] text-[#8F433C]' : 'border border-[#BDD0BC] bg-[#F0F6EF] text-[#36583D]'}`} role="status">
                  {statusMessage(membershipStatus)}
                </div>
              )}
              {leaveMessage && <p className="mt-4 rounded-xl border border-[#BDD0BC] bg-[#F0F6EF] p-4 leading-7 text-[#36583D]" role="status">{leaveMessage}</p>}
              {leaveError && <p className="mt-4 rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{leaveError}</p>}

              {membershipStatus === 'Active' && (
                <button className="mt-5 rounded-xl border border-[#B86D62] px-5 py-3 font-bold text-[#8F433C] hover:bg-[#FFF4F1]" type="button" onClick={() => { setLeaveError(''); setLeaveDialogOpen(true) }}>
                  مغادرة المجموعة
                </button>
              )}
              {joinSuccess && <p className="mt-4 rounded-xl border border-[#BDD0BC] bg-[#F0F6EF] p-4 leading-7 text-[#36583D]" role="status">{joinSuccess}</p>}
              {joinError && <p className="mt-4 rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{joinError}</p>}

              {!isAuthenticated && (
                <Link className="mt-5 inline-flex rounded-xl bg-[#49324F] px-5 py-3 font-bold text-white hover:bg-[#38263E]" to="/login">سجّل الدخول لطلب الانضمام</Link>
              )}

              {canShowJoinForm && (
                <GroupJoinForm
                  reason={reason}
                  expectations={expectations}
                  privacyAgreement={privacyAgreement}
                  fieldErrors={fieldErrors}
                  joinError={joinError}
                  joinLoading={joinLoading}
                  membershipStatus={membershipStatus}
                  onReasonChange={(value) => { setReason(value); setFieldErrors((current) => ({ ...current, reason: '' })) }}
                  onExpectationsChange={(value) => { setExpectations(value); setFieldErrors((current) => ({ ...current, expectations: '' })) }}
                  onPrivacyChange={(value) => { setPrivacyAgreement(value); setFieldErrors((current) => ({ ...current, privacyAgreement: '' })) }}
                  onSubmit={submitJoinRequest}
                />
              )}
            </section>

            <section className="mt-6 rounded-3xl border border-[#E9DCCB] bg-white p-5 sm:p-8" aria-labelledby="group-events-heading">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#A35F56]">لقاءات ومساحات مشتركة</p>
                  <h2 id="group-events-heading" className="mt-1 text-2xl font-bold">فعاليات المجموعة</h2>
                </div>
              </div>
              {!canViewGroupEvents ? (
                <p className="mt-5 rounded-xl bg-[#F8F5F1] p-4 leading-7 text-[#645D65]">فعاليات هذه المجموعة الخاصة متاحة للأعضاء النشطين وميسّر المجموعة.</p>
              ) : events.loading ? (
                <p className="mt-5 rounded-xl bg-[#F8F5F1] p-5 text-center text-[#645D65]" role="status">جارٍ تحميل الفعاليات…</p>
              ) : events.error ? (
                <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{events.error}</p>
              ) : events.items.length === 0 ? (
                <p className="mt-5 rounded-xl bg-[#F8F5F1] p-4 leading-7 text-[#645D65]">لا توجد فعاليات منشورة متاحة لهذه المجموعة حالياً.</p>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {events.items.map((event) => <GroupEventCard key={event.id} event={event} />)}
                </div>
              )}
            </section>
          </>
        )}

        {!groupLoading && !membershipLoading && groupNotFound && privateAccessStatus && (
          <section className="mt-8 rounded-3xl border border-[#E9DCCB] bg-white p-5 sm:p-8">
            <h1 className="text-2xl font-bold">تفاصيل المجموعة غير متاحة حالياً</h1>
            <p className="mt-3 leading-7 text-[#645D65]">قد تكون المجموعة خاصة، لذلك لن نعرض تفاصيلها قبل السماح بذلك.</p>
            <p className="mt-5 rounded-xl bg-[#F0F6EF] p-4 leading-7 text-[#36583D]" role="status">{statusMessage(membershipStatus)}</p>
            {canShowJoinForm && <GroupJoinForm
              reason={reason}
              expectations={expectations}
              privacyAgreement={privacyAgreement}
              fieldErrors={fieldErrors}
              joinError={joinError}
              joinLoading={joinLoading}
              membershipStatus={membershipStatus}
              onReasonChange={(value) => { setReason(value); setFieldErrors((current) => ({ ...current, reason: '' })) }}
              onExpectationsChange={(value) => { setExpectations(value); setFieldErrors((current) => ({ ...current, expectations: '' })) }}
              onPrivacyChange={(value) => { setPrivacyAgreement(value); setFieldErrors((current) => ({ ...current, privacyAgreement: '' })) }}
              onSubmit={submitJoinRequest}
            />}
          </section>
        )}

        {!groupLoading && !membershipLoading && groupError && !privateAccessStatus && (
          <section className="mt-8 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-6 text-[#8F433C]" role={groupNotFound ? 'status' : 'alert'}>
            <h1 className="text-2xl font-bold">{groupNotFound ? 'لم نعثر على هذه المجموعة' : 'تعذر تحميل المجموعة'}</h1>
            <p className="mt-2 leading-7">{groupNotFound ? 'قد تكون المجموعة غير متاحة أو أن رابطها غير صحيح.' : groupError}</p>
          </section>
        )}
      </main>
      <Footer />

      {leaveDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A28]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !leaveLoading) setLeaveDialogOpen(false) }}>
          <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="leave-group-title" aria-describedby="leave-group-description">
            <h2 id="leave-group-title" className="text-xl font-bold">مغادرة المجموعة</h2>
            <p id="leave-group-description" className="mt-3 leading-7 text-[#645D65]">هل أنت متأكد من رغبتك في مغادرة «{group?.title}»؟ يمكنك طلب الانضمام مجدداً لاحقاً.</p>
            {leaveError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">{leaveError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button className="flex-1 rounded-xl border border-[#D8C9B8] px-4 py-3 font-bold disabled:opacity-60" type="button" disabled={leaveLoading} onClick={() => setLeaveDialogOpen(false)}>إبقاء العضوية</button>
              <button className="flex-1 rounded-xl bg-[#8F433C] px-4 py-3 font-bold text-white disabled:opacity-60" type="button" disabled={leaveLoading} onClick={confirmLeaveGroup}>{leaveLoading ? 'جارٍ تحديث العضوية…' : 'نعم، غادر المجموعة'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function GroupEventCard({ event }) {
  const locationLabels = { online: 'عبر الإنترنت', indoor: 'مكان داخلي', outdoor: 'مكان خارجي' }
  const startsAt = event.startsAt ? new Date(event.startsAt) : null
  const formattedDate = startsAt && !Number.isNaN(startsAt.getTime())
    ? new Intl.DateTimeFormat('ar-JO', { dateStyle: 'long', timeStyle: 'short' }).format(startsAt)
    : 'سيُعلن عن الموعد'

  return (
    <Link to={`/events/${event.id}`} className="block overflow-hidden rounded-2xl border border-[#E9DCCB] bg-[#FFFEFC] text-inherit no-underline transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#805F7D]">
      {event.coverImageUrl && <img className="h-44 w-full object-cover" src={event.coverImageUrl} alt="" loading="lazy" />}
      <div className="p-5">
        <h3 className="text-lg font-bold">{event.title}</h3>
        {event.description && <p className="mt-2 whitespace-pre-line leading-7 text-[#645D65]">{event.description}</p>}
        <dl className="mt-4 space-y-2 text-sm text-[#645D65]">
          <div><dt className="inline font-semibold text-[#49324F]">التاريخ والوقت: </dt><dd className="inline">{formattedDate}</dd></div>
          {event.locationType && <div><dt className="inline font-semibold text-[#49324F]">نوع المكان: </dt><dd className="inline">{locationLabels[event.locationType] || event.locationType}</dd></div>}
          {event.locationDetails && <div><dt className="inline font-semibold text-[#49324F]">الموقع: </dt><dd className="inline">{event.locationDetails}</dd></div>}
          {event.host?.name && <div><dt className="inline font-semibold text-[#49324F]">المضيف: </dt><dd className="inline">{event.host.name}</dd></div>}
        </dl>
      </div>
    </Link>
  )
}

function GroupJoinForm({ reason, expectations, privacyAgreement, fieldErrors, joinError, joinLoading, membershipStatus, onReasonChange, onExpectationsChange, onPrivacyChange, onSubmit }) {
  return (
    <form className="mt-6 max-w-2xl space-y-4" noValidate onSubmit={onSubmit}>
      <label className="block">
        <span className="mb-2 block font-bold">ما سبب رغبتك في الانضمام؟</span>
        <textarea className="min-h-28 w-full rounded-xl border border-[#DDD3C9] px-4 py-3 leading-7 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" required maxLength={1000} value={reason} onChange={(event) => onReasonChange(event.target.value)} aria-invalid={Boolean(fieldErrors.reason)} />
        {fieldErrors.reason && <span className="mt-1 block text-sm text-[#A33E35]" role="alert">{fieldErrors.reason}</span>}
      </label>
      <label className="block">
        <span className="mb-2 block font-bold">ما الذي تتوقعه من المجموعة؟</span>
        <textarea className="min-h-28 w-full rounded-xl border border-[#DDD3C9] px-4 py-3 leading-7 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" required maxLength={1000} value={expectations} onChange={(event) => onExpectationsChange(event.target.value)} aria-invalid={Boolean(fieldErrors.expectations)} />
        {fieldErrors.expectations && <span className="mt-1 block text-sm text-[#A33E35]" role="alert">{fieldErrors.expectations}</span>}
      </label>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[#F8F5F1] p-4 leading-7">
        <input className="mt-2 h-4 w-4 accent-[#49324F]" type="checkbox" required checked={privacyAgreement} onChange={(event) => onPrivacyChange(event.target.checked)} />
        <span>أوافق على احترام خصوصية أعضاء المجموعة وعدم مشاركة ما يطرح فيها خارجها.</span>
      </label>
      {fieldErrors.privacyAgreement && <p className="text-sm text-[#A33E35]" role="alert">{fieldErrors.privacyAgreement}</p>}
      {joinError && <p className="rounded-xl border border-[#E6B9B2] bg-[#FFF4F1] p-4 leading-7 text-[#8F433C]" role="alert">{joinError}</p>}
      <button className="w-full rounded-xl bg-[#49324F] px-5 py-3 font-bold text-white hover:bg-[#38263E] disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-52" type="submit" disabled={joinLoading}>
        {joinLoading ? 'جارٍ إرسال الطلب…' : membershipStatus === 'Rejected' || membershipStatus === 'Left' ? 'إرسال طلب جديد' : 'طلب الانضمام'}
      </button>
    </form>
  )
}
