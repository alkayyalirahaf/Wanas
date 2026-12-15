import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import Footer from '../components/Footer'
import { getApiError } from '../components/apiMessages'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const topicLabels = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

function GroupCard({ group, isAuthenticated, membership, onJoin }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-[#E9DCCB] bg-white shadow-sm">
      <Link className="block rounded-3xl focus:outline-none focus:ring-2 focus:ring-[#D9785D] focus:ring-offset-2" to={`/groups/${group.id}`} aria-label={`عرض تفاصيل مجموعة ${group.title}`}>
        <div className="flex h-44 items-center justify-center bg-gradient-to-br from-[#F3EDE5] to-[#E9DCCB]">
          {group.coverImageUrl ? (
            <img className="h-full w-full object-cover" src={group.coverImageUrl} alt="" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full border border-white/70 bg-white/70 text-4xl font-bold text-[#9B718C]" aria-hidden="true">و</span>
          )}
        </div>
        <div className="p-5 pb-0 sm:p-6 sm:pb-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[#F5EBE5] px-3 py-1 text-sm font-semibold text-[#8F554D]">
              {topicLabels[group.topic] || group.topic || 'مجتمع دعم'}
            </span>
            <span className="rounded-full bg-[#EEF3ED] px-3 py-1 text-sm text-[#49654F]">
              {group.isPrivate ? 'مجموعة خاصة' : 'مجموعة عامة'}
            </span>
          </div>
          <h2 className="text-xl font-bold text-[#49324F]">{group.title}</h2>
          <p className="mt-3 min-h-12 whitespace-pre-line leading-7 text-[#645D65]">
            {group.description || 'مساحة آمنة للتواصل وتبادل الخبرات والدعم.'}
          </p>
          {group.memberships_count !== undefined && group.memberships_count !== null && (
            <p className="mt-4 text-sm text-[#766D75]">{group.memberships_count} أعضاء نشطون</p>
          )}
        </div>
      </Link>
      <div className="p-5 pt-5 sm:p-6 sm:pt-5">
        {isAuthenticated ? (!membership || membership.loading) ? (
          <p className="rounded-xl bg-[#F5F0EA] px-4 py-3 text-center text-sm text-[#645D65]" role="status">جارٍ التحقق من حالة عضويتك…</p>
        ) : membership?.error ? (
          <p className="rounded-xl bg-[#FFF4F1] px-4 py-3 text-center text-sm text-[#8F433C]" role="alert">تعذّر التحقق من حالة العضوية. يمكنك مراجعة تفاصيل المجموعة.</p>
        ) : membership?.status === 'Active' ? (
          <p className="rounded-xl bg-[#EEF3ED] px-4 py-3 text-center font-semibold text-[#49654F]" role="status">أنت عضو في هذه المجموعة</p>
        ) : membership?.status === 'Pending' ? (
          <p className="rounded-xl bg-[#FFF5E8] px-4 py-3 text-center font-semibold text-[#8C5A22]" role="status">طلبك قيد المراجعة</p>
        ) : (
            <button
              className="w-full rounded-xl bg-[#49324F] px-5 py-3 font-semibold text-white transition hover:bg-[#38263D] focus:outline-none focus:ring-2 focus:ring-[#D9785D] focus:ring-offset-2"
              type="button"
              onClick={() => onJoin(group)}
            >
              {membership?.status === 'Rejected' || membership?.status === 'Left' ? 'إرسال طلب جديد' : 'طلب الانضمام'}
            </button>
          ) : (
            <Link
              className="block w-full rounded-xl bg-[#49324F] px-5 py-3 text-center font-semibold text-white transition hover:bg-[#38263D] focus:outline-none focus:ring-2 focus:ring-[#D9785D] focus:ring-offset-2"
              to="/login"
            >
              سجّل الدخول للانضمام
            </Link>
          )}
      </div>
    </article>
  )
}

export default function GroupsPage() {
  const { isAuthenticated } = useAuth()
  const [groups, setGroups] = useState([])
  const [search, setSearch] = useState('')
  const [topic, setTopic] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [reason, setReason] = useState('')
  const [expectations, setExpectations] = useState('')
  const [privacyAgreement, setPrivacyAgreement] = useState(false)
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState('')
  const [memberships, setMemberships] = useState({})

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      setLoading(true)
      setLoadError('')
      try {
        const response = await axiosInstance.get('/groups', {
          params: { search: search || undefined, topic: topic || undefined, page },
        })
        if (!isCurrent) return
        const result = response.data
        setGroups(Array.isArray(result.data) ? result.data : [])
        setMemberships(Object.fromEntries((result.data || []).map((group) => [
          group.id,
          { loading: false, status: group.current_user_membership_status || null, error: '' },
        ])))
        setPagination({
          current_page: result.current_page || 1,
          last_page: result.last_page || 1,
          total: result.total || 0,
        })
      } catch (error) {
        if (isCurrent) setLoadError(getApiError(error))
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadGroups()
    return () => { isCurrent = false }
  }, [search, topic, page, reloadKey])

  function changeSearch(value) {
    setSearch(value)
    setPage(1)
  }

  function changeTopic(value) {
    setTopic(value)
    setPage(1)
  }

  function openJoinForm(group) {
    setSelectedGroup(group)
    setReason('')
    setExpectations('')
    setPrivacyAgreement(false)
    setJoinError('')
    setJoinSuccess('')
  }

  async function submitJoinRequest(event) {
    event.preventDefault()
    if (joinLoading || !selectedGroup) return
    if (!reason.trim()) {
      setJoinError('يرجى توضيح سبب رغبتك في الانضمام.')
      return
    }
    if (!expectations.trim()) {
      setJoinError('يرجى توضيح ما تتوقعه من المجموعة.')
      return
    }
    if (!privacyAgreement) {
      setJoinError('يرجى الموافقة على احترام خصوصية أعضاء المجموعة.')
      return
    }
    setJoinLoading(true)
    setJoinError('')
    setJoinSuccess('')
    try {
      const response = await axiosInstance.post(`/groups/${selectedGroup.id}/join`, {
        reason,
        expectations,
        privacyAgreement,
      })
      const status = response.data?.membership?.status
      setMemberships((current) => ({ ...current, [selectedGroup.id]: { loading: false, status: status || (selectedGroup.isPrivate ? 'Pending' : 'Active'), error: '' } }))
      setJoinSuccess(status === 'Pending' || selectedGroup.isPrivate
        ? 'تم إرسال طلبك بنجاح. سيبقى قيد المراجعة حتى يوافق مسؤول المجموعة.'
        : 'تم انضمامك إلى المجموعة بنجاح. نتمنى لك تجربة داعمة ومريحة.')
    } catch (error) {
      if (error.response?.status === 409) {
        setJoinError('لديك عضوية نشطة أو طلب انضمام قيد المراجعة لهذه المجموعة.')
      } else if (error.response?.data?.errors) {
        const fieldLabels = {
          reason: 'سبب الانضمام',
          expectations: 'توقعاتك من المجموعة',
          privacyAgreement: 'الموافقة على الخصوصية',
        }
        const messages = Object.entries(error.response.data.errors).flatMap(([field, errors]) => {
          const label = fieldLabels[field] || 'البيانات المدخلة'
          return errors.map((message) => {
            if (message.toLowerCase().includes('required')) return `${label}: هذا الحقل مطلوب.`
            if (message.toLowerCase().includes('accepted')) return 'يرجى الموافقة على احترام الخصوصية.'
            if (message.toLowerCase().includes('maximum')) return `${label}: الحد الأقصى ١٠٠٠ حرف.`
            return `${label}: يرجى مراجعة القيمة المدخلة.`
          })
        })
        setJoinError(messages.join(' '))
      } else {
        setJoinError(getApiError(error))
      }
    } finally {
      setJoinLoading(false)
    }
  }

  function closeJoinForm() {
    if (!joinLoading) setSelectedGroup(null)
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="min-h-[60vh]">
        <section className="bg-gradient-to-b from-[#F3EDE5] to-[#FAF6F0] px-4 pb-10 pt-12 sm:px-6 sm:pb-14 sm:pt-16">
          <div className="mx-auto max-w-7xl">
            <p className="mb-3 font-semibold text-[#A35F56]">مساحات آمنة للتواصل</p>
            <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">مجتمعات تشبهك وتفهم تجربتك</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-[#645D65] sm:text-lg">
              اكتشف مجموعات الدعم في ونس، وتواصل مع أشخاص يشاركونك الاهتمامات والتجارب في بيئة تحترم الخصوصية.
            </p>
            <div className="mt-8 grid gap-3 rounded-2xl border border-[#E9DCCB] bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,280px)] sm:p-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">ابحث في المجموعات</span>
                <input
                  className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 text-[#49324F] outline-none placeholder:text-[#9A9198] focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]"
                  type="search"
                  value={search}
                  onChange={(event) => changeSearch(event.target.value)}
                  placeholder="اكتب اسم المجموعة أو وصفها"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">الموضوع</span>
                <select
                  className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 text-[#49324F] outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]"
                  value={topic}
                  onChange={(event) => changeTopic(event.target.value)}
                >
                  <option value="">كل الموضوعات</option>
                  {Object.entries(topicLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">مجموعات الدعم</h2>
              {!loading && !loadError && <p className="mt-1 text-sm text-[#766D75]">{pagination.total} مجموعة متاحة</p>}
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#E9DCCB] bg-white px-5 py-12 text-center text-[#645D65]" role="status">جارٍ تحميل المجموعات…</div>
          ) : loadError ? (
            <div className="rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] px-5 py-8 text-center text-[#8F433C]" role="alert">
              <p>{loadError}</p>
              <button className="mt-4 rounded-lg border border-[#B86D62] px-4 py-2 font-semibold" type="button" onClick={() => setReloadKey((current) => current + 1)}>إعادة المحاولة</button>
            </div>
          ) : groups.length === 0 ? (
            <div className="rounded-2xl border border-[#E9DCCB] bg-white px-5 py-12 text-center">
              <h3 className="text-xl font-bold">لم نعثر على مجموعات مطابقة</h3>
              <p className="mt-2 text-[#645D65]">جرّب تغيير كلمات البحث أو اختيار موضوع آخر.</p>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map((group) => <GroupCard key={group.id} group={group} isAuthenticated={isAuthenticated} membership={memberships[group.id]} onJoin={openJoinForm} />)}
              </div>
              {pagination.last_page > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات المجموعات">
                  <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>السابق</button>
                  <span className="text-sm text-[#645D65]">صفحة {pagination.current_page} من {pagination.last_page}</span>
                  <button className="rounded-lg border border-[#D8C9B8] bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={page >= pagination.last_page || loading} onClick={() => setPage((current) => current + 1)}>التالي</button>
                </nav>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />

      {selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#241A28]/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeJoinForm() }}>
          <section className="my-auto max-h-[95vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="join-title">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="join-title" className="text-2xl font-bold">طلب الانضمام إلى {selectedGroup.title}</h2>
                <p className="mt-2 leading-7 text-[#645D65]">شاركنا ما يناسبك حتى نساعد في جعل تجربتك داخل المجموعة مريحة وداعمة.</p>
              </div>
              <button className="rounded-lg px-2 py-1 text-2xl leading-none text-[#766D75] hover:bg-[#F5F0EA] disabled:opacity-50" type="button" aria-label="إغلاق" onClick={closeJoinForm} disabled={joinLoading}>×</button>
            </div>
            {joinSuccess ? (
              <div className="mt-6 rounded-xl border border-[#BDD0BC] bg-[#F0F6EF] p-4 leading-7 text-[#36583D]" role="status">{joinSuccess}</div>
            ) : (
              <form className="mt-6 space-y-4" noValidate onSubmit={submitJoinRequest}>
                <label className="block">
                  <span className="mb-2 block font-semibold">ما سبب رغبتك في الانضمام؟</span>
                  <textarea className="min-h-24 w-full rounded-xl border border-[#DDD3C9] px-4 py-3 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
                </label>
                <label className="block">
                  <span className="mb-2 block font-semibold">ما الذي تتوقعه من المجموعة؟</span>
                  <textarea className="min-h-24 w-full rounded-xl border border-[#DDD3C9] px-4 py-3 outline-none focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" required maxLength={1000} value={expectations} onChange={(event) => setExpectations(event.target.value)} />
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[#F8F5F1] p-4 leading-7">
                  <input className="mt-2 h-4 w-4 accent-[#49324F]" type="checkbox" required checked={privacyAgreement} onChange={(event) => setPrivacyAgreement(event.target.checked)} />
                  <span>أوافق على احترام خصوصية أعضاء المجموعة وعدم مشاركة ما يطرح فيها خارجها.</span>
                </label>
                {joinError && <p className="rounded-lg bg-[#FFF1EE] p-3 leading-6 text-[#8F433C]" role="alert">{joinError}</p>}
                <button className="w-full rounded-xl bg-[#49324F] px-5 py-3 font-semibold text-white hover:bg-[#38263D] disabled:cursor-wait disabled:opacity-60" type="submit" disabled={joinLoading}>
                  {joinLoading ? 'جارٍ إرسال الطلب…' : 'إرسال طلب الانضمام'}
                </button>
              </form>
            )}
            {joinSuccess && <button className="mt-5 w-full rounded-xl bg-[#49324F] px-5 py-3 font-semibold text-white" type="button" onClick={closeJoinForm}>إغلاق</button>}
          </section>
        </div>
      )}
    </div>
  )
}
