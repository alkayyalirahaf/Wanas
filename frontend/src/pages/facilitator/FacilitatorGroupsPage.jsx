import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

const emptyGroupForm = {
  title: '',
  topic: '',
  description: '',
  isPrivate: false,
}

function FacilitatorGroupsPage() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [actionGroupId, setActionGroupId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [groupForm, setGroupForm] = useState(emptyGroupForm)
  const [coverImage, setCoverImage] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const previewRef = useRef('')
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [createLoading, setCreateLoading] = useState(false)

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  }, [])

  function changeCoverImage(event) {
    const file = event.target.files?.[0] || null
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreviewUrl('')
    setCoverImage(null)
    setFormErrors((current) => ({ ...current, coverImage: '' }))

    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      event.target.value = ''
      setFormErrors((current) => ({ ...current, coverImage: 'اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميغابايت.' }))
      return
    }
    const url = URL.createObjectURL(file)
    previewRef.current = url
    setPreviewUrl(url)
    setCoverImage(file)
  }

  useEffect(() => {
    let isCurrent = true

    async function loadGroups() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/facilitator/groups', { params: { page } })
        const pageData = response.data

        if (!isCurrent) return

        setGroups(Array.isArray(pageData?.data) ? pageData.data : [])
        setPagination({
          currentPage: Number(pageData?.current_page || page),
          lastPage: Number(pageData?.last_page || 1),
          total: Number(pageData?.total || 0),
        })
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.response?.data?.message || 'تعذر تحميل قروباتك حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadGroups()

    return () => {
      isCurrent = false
    }
  }, [page, retryCount, refreshCount])

  async function changeGroupStatus(group) {
    const isActive = group.status === 'Active'
    const actionLabel = isActive ? 'أرشفة' : 'استعادة'
    const confirmed = window.confirm(`هل أنت متأكد من ${actionLabel} مجموعة "${group.title}"؟`)

    if (!confirmed) return

    setActionGroupId(group.id)
    setActionError('')
    setMessage('')

    try {
      const endpoint = isActive
        ? `/facilitator/groups/${group.id}/archive`
        : `/facilitator/groups/${group.id}/restore`

      await api.patch(endpoint)
      setMessage(isActive ? 'تمت أرشفة المجموعة.' : 'تمت استعادة المجموعة.')
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'تعذر تحديث حالة المجموعة حالياً.')
    } finally {
      setActionGroupId(null)
    }
  }

  function changeFormField(event) {
    const { name, value } = event.target

    if (name === 'isPrivate') {
      setGroupForm({ ...groupForm, isPrivate: value === 'true' })
      return
    }

    setGroupForm({ ...groupForm, [name]: value })
  }

  function openCreateForm() {
    setGroupForm(emptyGroupForm)
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreviewUrl('')
    setCoverImage(null)
    setFormErrors({})
    setFormError('')
    setShowCreateForm(true)
  }

  function validateGroupForm() {
    const newErrors = {}

    if (!groupForm.title.trim()) {
      newErrors.title = 'عنوان القروب مطلوب.'
    }

    if (groupForm.title.length > 150) {
      newErrors.title = 'يجب ألا يتجاوز العنوان 150 حرفاً.'
    }

    if (groupForm.topic.length > 50) {
      newErrors.topic = 'يجب ألا يتجاوز الموضوع 50 حرفاً.'
    }

    setFormErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function createGroup(event) {
    event.preventDefault()
    setFormError('')

    if (!validateGroupForm()) return

    setCreateLoading(true)

    try {
      const data = new FormData()
      data.append('title', groupForm.title)
      data.append('topic', groupForm.topic)
      data.append('description', groupForm.description)
      data.append('isPrivate', groupForm.isPrivate ? '1' : '0')
      if (coverImage) data.append('coverImage', coverImage)
      const response = await api.post('/facilitator/groups', data)
      const createdGroupId = response.data?.group?.id

      if (!createdGroupId) {
        setFormError('تم إنشاء القروب، لكن تعذر فتح صفحة تفاصيله.')
        return
      }

      navigate(`/facilitator/groups/${createdGroupId}`)
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors

      if (apiErrors) {
        const newErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          newErrors[fieldName] = messages[0]
        })
        setFormErrors(newErrors)
      }

      setFormError(requestError.response?.data?.message || 'تعذر إنشاء القروب حالياً. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setCreateLoading(false)
    }
  }

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold text-wanas-coral">إدارة مجموعاتك</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum">قروباتي</h1>
          </div>
          <button
            className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={openCreateForm}
            disabled={createLoading}
          >
            إنشاء قروب
          </button>
        </div>
        {!loading && !error && <p className="mt-3 text-sm text-wanas-muted">إجمالي مجموعاتك: {pagination.total}</p>}

        {showCreateForm && (
          <form className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-5 sm:p-6" onSubmit={createGroup}>
            <h2 className="text-xl font-bold text-wanas-plum">إنشاء قروب جديد</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-wanas-plum">
                عنوان القروب <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="title" value={groupForm.title} onChange={changeFormField} maxLength={150} required />
                {formErrors.title && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.title}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                الموضوع
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="topic" value={groupForm.topic} onChange={changeFormField} maxLength={50} />
                {formErrors.topic && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.topic}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum sm:col-span-2">
                الوصف
                <textarea className="mt-2 min-h-28 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal leading-7 text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="description" value={groupForm.description} onChange={changeFormField} />
                {formErrors.description && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.description}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                صورة الغلاف (اختياري)
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" type="file" name="coverImage" accept="image/jpeg,image/png,image/webp" onChange={changeCoverImage} />
                <span className="mt-1 block text-xs font-normal text-wanas-muted">JPG أو PNG أو WebP، حتى 5 ميغابايت.</span>
                {previewUrl && <img className="mt-3 h-36 w-full rounded-xl object-cover" src={previewUrl} alt="معاينة صورة الغلاف" />}
                {formErrors.coverImage && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.coverImage}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                خصوصية القروب <span className="text-wanas-coral">*</span>
                <select className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="isPrivate" value={String(groupForm.isPrivate)} onChange={changeFormField} required>
                  <option value="false">عام</option>
                  <option value="true">خاص</option>
                </select>
                {formErrors.isPrivate && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.isPrivate}</span>}
              </label>
            </div>
            {formError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-sm text-[#8F433C]" role="alert">{formError}</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              <button className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={createLoading}>
                {createLoading ? 'جارٍ الإنشاء…' : 'حفظ القروب'}
              </button>
              <button className="rounded-xl border border-wanas-line bg-white px-5 py-3 font-bold text-wanas-plum disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => setShowCreateForm(false)} disabled={createLoading}>إلغاء</button>
            </div>
          </form>
        )}

        {message && <p className="mt-5 rounded-xl bg-[#EEF3ED] p-4 text-[#49654F]" role="status">{message}</p>}
        {actionError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{actionError}</p>}

        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل قروباتك…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && groups.length === 0 && (
          <p className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-8 text-center text-wanas-muted">لا توجد مجموعات في هذه الصفحة.</p>
        )}
        {!loading && !error && groups.length > 0 && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {groups.map((group) => (
              <article className="rounded-2xl border border-wanas-line bg-wanas-cream p-4" key={group.id}>
                <div className="flex items-start gap-3">
                  {group.coverImageUrl && <img className="h-20 w-20 shrink-0 rounded-xl object-cover" src={group.coverImageUrl} alt="" loading="lazy" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="break-words text-lg font-bold text-wanas-plum">{group.title}</h2>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${group.status === 'Active' ? 'bg-[#EEF3ED] text-[#49654F]' : 'bg-wanas-beige text-wanas-plum'}`}>
                        {group.status === 'Active' ? 'نشطة' : 'مؤرشفة'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-wanas-muted">{group.topic || 'مجموعة دعم'} · {group.isPrivate ? 'مجموعة خاصة' : 'مجموعة عامة'}</p>
                    {group.description && <p className="mt-2 line-clamp-2 break-words text-sm text-wanas-muted">{group.description}</p>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link className="rounded-xl bg-wanas-plum px-4 py-2 text-sm font-bold text-white hover:bg-wanas-plum-deep" to={`/facilitator/groups/${group.id}`}>إدارة المجموعة</Link>
                  <Link className="rounded-xl border border-wanas-line bg-white px-4 py-2 text-sm font-bold text-wanas-plum" to={`/facilitator/groups/${group.id}`} state={{ editGroup: true }}>تعديل</Link>
                  <button
                    className="rounded-xl border border-wanas-lavender bg-white px-4 py-2.5 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:cursor-not-allowed disabled:opacity-60"
                    type="button"
                    onClick={() => changeGroupStatus(group)}
                    disabled={actionGroupId !== null}
                  >
                    {actionGroupId === group.id ? 'جارٍ التحديث…' : group.status === 'Active' ? 'أرشفة' : 'استعادة'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && pagination.lastPage > 1 && (
          <nav className="mt-7 flex flex-wrap items-center justify-center gap-3" aria-label="صفحات قروباتي">
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage <= 1} onClick={() => setPage((currentPage) => currentPage - 1)}>السابق</button>
            <span className="text-sm text-wanas-muted">صفحة {pagination.currentPage} من {pagination.lastPage}</span>
            <button className="rounded-lg border border-wanas-line bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => setPage((currentPage) => currentPage + 1)}>التالي</button>
          </nav>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorGroupsPage
