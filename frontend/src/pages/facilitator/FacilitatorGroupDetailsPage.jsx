import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

function FacilitatorGroupDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const openEditOnLoad = useRef(Boolean(location.state?.editGroup))
  const [group, setGroup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [showEditForm, setShowEditForm] = useState(false)
  const [editForm, setEditForm] = useState({
    title: '',
    topic: '',
    description: '',
    coverImageUrl: '',
    isPrivate: false,
  })
  const [editErrors, setEditErrors] = useState({})
  const [editError, setEditError] = useState('')
  const [editLoading, setEditLoading] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadGroup() {
      setLoading(true)
      setError('')
      setNotFound(false)
      setGroup(null)

      if (!id || !/^[1-9]\d*$/.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }

      try {
        const response = await api.get(`/facilitator/groups/${id}`)
        if (isCurrent) {
          const loadedGroup = response.data || null
          setGroup(loadedGroup)
          if (loadedGroup && openEditOnLoad.current) {
            openEditOnLoad.current = false
            setEditForm({
              title: loadedGroup.title || '',
              topic: loadedGroup.topic || '',
              description: loadedGroup.description || '',
              coverImageUrl: loadedGroup.coverImageUrl || '',
              isPrivate: Boolean(loadedGroup.isPrivate),
            })
            setShowEditForm(true)
          }
        }
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(requestError.response?.data?.message || 'تعذر تحميل تفاصيل المجموعة حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadGroup()

    return () => {
      isCurrent = false
    }
  }, [id, retryCount, refreshCount])

  async function changeGroupStatus() {
    if (!group) return

    const isActive = group.status === 'Active'
    const actionLabel = isActive ? 'أرشفة' : 'استعادة'
    const confirmed = window.confirm(`هل أنت متأكد من ${actionLabel} مجموعة "${group.title}"؟`)

    if (!confirmed) return

    setActionLoading(true)
    setActionError('')
    setMessage('')

    try {
      const endpoint = isActive
        ? `/facilitator/groups/${id}/archive`
        : `/facilitator/groups/${id}/restore`

      await api.patch(endpoint)
      setMessage(isActive ? 'تمت أرشفة المجموعة.' : 'تمت استعادة المجموعة.')
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setActionError('المجموعة غير موجودة أو لم تعد متاحة لهذا الإجراء.')
      } else {
        setActionError(requestError.response?.data?.message || 'تعذر تحديث حالة المجموعة حالياً.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  function openEditForm() {
    setEditForm({
      title: group.title || '',
      topic: group.topic || '',
      description: group.description || '',
      coverImageUrl: group.coverImageUrl || '',
      isPrivate: Boolean(group.isPrivate),
    })
    setEditErrors({})
    setEditError('')
    setMessage('')
    setShowEditForm(true)
  }

  function changeEditField(event) {
    const { name, value } = event.target

    if (name === 'isPrivate') {
      setEditForm({ ...editForm, isPrivate: value === 'true' })
      return
    }

    setEditForm({ ...editForm, [name]: value })
  }

  function validateEditForm() {
    const newErrors = {}

    if (!editForm.title.trim()) {
      newErrors.title = 'عنوان القروب مطلوب.'
    }

    if (editForm.title.length > 150) {
      newErrors.title = 'يجب ألا يتجاوز العنوان 150 حرفاً.'
    }

    if (editForm.topic.length > 50) {
      newErrors.topic = 'يجب ألا يتجاوز الموضوع 50 حرفاً.'
    }

    if (editForm.coverImageUrl.length > 255) {
      newErrors.coverImageUrl = 'يجب ألا يتجاوز رابط الصورة 255 حرفاً.'
    }

    setEditErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function updateGroup(event) {
    event.preventDefault()
    setEditError('')
    setMessage('')

    if (!validateEditForm()) return

    setEditLoading(true)

    try {
      await api.patch(`/facilitator/groups/${id}`, editForm)
      setShowEditForm(false)
      setMessage('تم تحديث بيانات القروب بنجاح.')
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors

      if (apiErrors) {
        const newErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          newErrors[fieldName] = messages[0]
        })
        setEditErrors(newErrors)
      }

      setEditError(requestError.response?.data?.message || 'تعذر تحديث القروب حالياً. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setEditLoading(false)
    }
  }

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/facilitator/groups">← العودة إلى قروباتي</Link>

        {loading && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل تفاصيل المجموعة…</p>}
        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">
            <p>{error}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && notFound && (
          <div className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-6">
            <h1 className="text-2xl font-bold text-wanas-plum">لم نعثر على هذه المجموعة</h1>
            <p className="mt-2 text-wanas-muted">قد تكون المجموعة غير موجودة أو لا تتبع حسابك.</p>
          </div>
        )}
        {!loading && !error && !notFound && group && (
          <article className="mt-6 overflow-hidden rounded-2xl border border-wanas-line bg-wanas-cream">
            {group.coverImageUrl && <img className="h-48 w-full object-cover sm:h-64" src={group.coverImageUrl} alt="" />}
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold text-wanas-coral">{group.topic || 'مجموعة دعم'}</p>
                <span className={`rounded-full px-3 py-1 text-sm font-bold ${group.status === 'Active' ? 'bg-[#EEF3ED] text-[#49654F]' : 'bg-wanas-beige text-wanas-plum'}`}>
                  {group.status === 'Active' ? 'نشطة' : 'مؤرشفة'}
                </span>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold text-wanas-plum">{group.title}</h1>
              {group.description && <p className="mt-4 whitespace-pre-line leading-8 text-wanas-muted">{group.description}</p>}

              <button
                className="mt-5 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                onClick={openEditForm}
                disabled={editLoading}
              >
                تعديل القروب
              </button>

              {showEditForm && (
                <form className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-6" onSubmit={updateGroup}>
                  <h2 className="text-xl font-bold text-wanas-plum">تعديل بيانات القروب</h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-wanas-plum">
                      عنوان القروب <span className="text-wanas-coral">*</span>
                      <input className="mt-2 w-full rounded-xl border border-wanas-line bg-wanas-cream px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="title" value={editForm.title} onChange={changeEditField} maxLength={150} required />
                      {editErrors.title && <span className="mt-1 block text-xs text-red-700" role="alert">{editErrors.title}</span>}
                    </label>
                    <label className="text-sm font-semibold text-wanas-plum">
                      الموضوع
                      <input className="mt-2 w-full rounded-xl border border-wanas-line bg-wanas-cream px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="topic" value={editForm.topic} onChange={changeEditField} maxLength={50} />
                      {editErrors.topic && <span className="mt-1 block text-xs text-red-700" role="alert">{editErrors.topic}</span>}
                    </label>
                    <label className="text-sm font-semibold text-wanas-plum sm:col-span-2">
                      الوصف
                      <textarea className="mt-2 min-h-28 w-full rounded-xl border border-wanas-line bg-wanas-cream px-4 py-3 font-normal leading-7 text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="description" value={editForm.description} onChange={changeEditField} />
                      {editErrors.description && <span className="mt-1 block text-xs text-red-700" role="alert">{editErrors.description}</span>}
                    </label>
                    <label className="text-sm font-semibold text-wanas-plum">
                      رابط صورة الغلاف
                      <input className="mt-2 w-full rounded-xl border border-wanas-line bg-wanas-cream px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="coverImageUrl" value={editForm.coverImageUrl} onChange={changeEditField} maxLength={255} />
                      {editErrors.coverImageUrl && <span className="mt-1 block text-xs text-red-700" role="alert">{editErrors.coverImageUrl}</span>}
                    </label>
                    <label className="text-sm font-semibold text-wanas-plum">
                      خصوصية القروب <span className="text-wanas-coral">*</span>
                      <select className="mt-2 w-full rounded-xl border border-wanas-line bg-wanas-cream px-4 py-3 font-normal text-wanas-ink focus:border-wanas-lavender focus:outline-none" name="isPrivate" value={String(editForm.isPrivate)} onChange={changeEditField} required>
                        <option value="false">عام</option>
                        <option value="true">خاص</option>
                      </select>
                      {editErrors.isPrivate && <span className="mt-1 block text-xs text-red-700" role="alert">{editErrors.isPrivate}</span>}
                    </label>
                  </div>
                  {editError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-sm text-[#8F433C]" role="alert">{editError}</p>}
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={editLoading}>
                      {editLoading ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}
                    </button>
                    <button className="rounded-xl border border-wanas-line bg-wanas-cream px-5 py-3 font-bold text-wanas-plum disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => setShowEditForm(false)} disabled={editLoading}>إلغاء</button>
                  </div>
                </form>
              )}

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-wanas-line bg-white p-4">
                  <dt className="text-sm text-wanas-muted">نوع المجموعة</dt>
                  <dd className="mt-1 font-bold text-wanas-plum">{group.isPrivate ? 'خاصة' : 'عامة'}</dd>
                </div>
                {group.memberships_count != null && (
                  <div className="rounded-xl border border-wanas-line bg-white p-4">
                    <dt className="text-sm text-wanas-muted">عدد العضويات</dt>
                    <dd className="mt-1 text-2xl font-extrabold text-wanas-plum">{group.memberships_count}</dd>
                  </div>
                )}
              </dl>

              {message && <p className="mt-5 rounded-xl bg-[#EEF3ED] p-4 text-[#49654F]" role="status">{message}</p>}
              {actionError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-[#8F433C]" role="alert">{actionError}</p>}
              <button
                className="mt-6 rounded-xl border border-wanas-lavender bg-white px-5 py-3 font-bold text-wanas-plum hover:border-wanas-coral disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                onClick={changeGroupStatus}
                disabled={actionLoading}
              >
                {actionLoading ? 'جارٍ التحديث…' : group.status === 'Active' ? 'أرشفة المجموعة' : 'استعادة المجموعة'}
              </button>
            </div>
          </article>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorGroupDetailsPage
