import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FacilitatorLayout from '../../components/layout/FacilitatorLayout.jsx'
import api from '../../services/axios.js'

const emptyEventForm = {
  groupId: '',
  title: '',
  description: '',
  locationType: 'online',
  locationDetails: '',
  capacity: '',
  startsAt: '',
  endsAt: '',
  coverImageUrl: '',
}

function toLocalDateTime(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 16)
}

function FacilitatorEventFormPage({ mode }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEditing = mode === 'edit'
  const [groups, setGroups] = useState([])
  const [event, setEvent] = useState(null)
  const [form, setForm] = useState(emptyEventForm)
  const [loading, setLoading] = useState(isEditing)
  const [groupsLoading, setGroupsLoading] = useState(!isEditing)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    if (isEditing) return undefined

    let isCurrent = true

    async function loadActiveGroups() {
      setGroupsLoading(true)
      setError('')

      try {
        const firstResponse = await api.get('/facilitator/groups', { params: { page: 1 } })
        const firstPage = firstResponse.data
        let allGroups = Array.isArray(firstPage?.data) ? firstPage.data : []
        const lastPage = Number(firstPage?.last_page || 1)

        for (let nextPage = 2; nextPage <= lastPage; nextPage += 1) {
          const response = await api.get('/facilitator/groups', { params: { page: nextPage } })
          allGroups = [...allGroups, ...(Array.isArray(response.data?.data) ? response.data.data : [])]
        }

        if (isCurrent) setGroups(allGroups.filter((group) => group.status === 'Active'))
      } catch (requestError) {
        if (isCurrent) setError(requestError.response?.data?.message || 'تعذر تحميل القروبات النشطة حالياً.')
      } finally {
        if (isCurrent) setGroupsLoading(false)
      }
    }

    loadActiveGroups()

    return () => {
      isCurrent = false
    }
  }, [isEditing])

  useEffect(() => {
    if (!isEditing) return undefined

    let isCurrent = true

    async function loadEvent() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get(`/facilitator/events/${id}`)
        const currentEvent = response.data?.event

        if (!isCurrent) return

        if (!currentEvent) {
          setError('لم نعثر على هذه الفعالية.')
          return
        }

        setEvent(currentEvent)
        setForm({
          groupId: String(currentEvent.groupId || ''),
          title: currentEvent.title || '',
          description: currentEvent.description || '',
          locationType: currentEvent.locationType || 'online',
          locationDetails: currentEvent.locationDetails || '',
          capacity: String(currentEvent.capacity ?? ''),
          startsAt: toLocalDateTime(currentEvent.startsAt),
          endsAt: toLocalDateTime(currentEvent.endsAt),
          coverImageUrl: currentEvent.coverImageUrl || '',
        })
      } catch (requestError) {
        if (!isCurrent) return
        setError(requestError.response?.data?.message || 'تعذر تحميل بيانات الفعالية للتعديل.')
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadEvent()

    return () => {
      isCurrent = false
    }
  }, [id, isEditing])

  function changeField(eventChange) {
    setForm({ ...form, [eventChange.target.name]: eventChange.target.value })
  }

  function validateForm() {
    const nextErrors = {}

    if (!isEditing && !form.groupId) nextErrors.groupId = 'اختر القروب.'
    if (!form.title.trim()) nextErrors.title = 'عنوان الفعالية مطلوب.'
    if (form.title.length > 200) nextErrors.title = 'يجب ألا يتجاوز العنوان 200 حرف.'
    if (!['online', 'indoor', 'outdoor'].includes(form.locationType)) nextErrors.locationType = 'اختر نوع المكان.'
    if (!form.locationDetails.trim()) nextErrors.locationDetails = 'تفاصيل المكان مطلوبة.'
    if (form.locationDetails.length > 255) nextErrors.locationDetails = 'يجب ألا تتجاوز تفاصيل المكان 255 حرفاً.'

    const capacityNumber = Number(form.capacity)
    if (!Number.isInteger(capacityNumber) || capacityNumber < 1) {
      nextErrors.capacity = 'أدخل سعة صحيحة لا تقل عن شخص واحد.'
    } else if (isEditing && capacityNumber < Number(event?.attendees_count || 0)) {
      nextErrors.capacity = `لا يمكن أن تقل السعة عن عدد الحضور الحالي (${event.attendees_count}).`
    }

    const startTime = new Date(form.startsAt).getTime()
    const endTime = new Date(form.endsAt).getTime()

    if (!form.startsAt || Number.isNaN(startTime)) {
      nextErrors.startsAt = 'موعد البداية مطلوب.'
    } else if (startTime <= Date.now()) {
      nextErrors.startsAt = 'يجب أن يكون موعد البداية في المستقبل.'
    }

    if (!form.endsAt || Number.isNaN(endTime)) {
      nextErrors.endsAt = 'موعد النهاية مطلوب.'
    } else if (!Number.isNaN(startTime) && endTime <= startTime) {
      nextErrors.endsAt = 'يجب أن يكون موعد النهاية بعد موعد البداية.'
    }

    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitForm(eventSubmit) {
    eventSubmit.preventDefault()
    setFormError('')
    setFieldErrors({})

    if (!validateForm()) return

    setSubmitLoading(true)
    const payload = {
      title: form.title,
      description: form.description,
      locationType: form.locationType,
      locationDetails: form.locationDetails,
      capacity: Number(form.capacity),
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      coverImageUrl: form.coverImageUrl,
    }

    if (!isEditing) payload.groupId = Number(form.groupId)

    try {
      if (isEditing) {
        await api.patch(`/facilitator/events/${id}`, payload)
        navigate(`/facilitator/events/${id}`, { replace: true, state: { message: 'تم تحديث الفعالية بنجاح.' } })
      } else {
        const response = await api.post('/facilitator/events', payload)
        const createdEventId = response.data?.event?.id

        if (createdEventId) {
          navigate(`/facilitator/events/${createdEventId}`, { replace: true, state: { message: 'تم إنشاء الفعالية بنجاح.' } })
        } else {
          navigate('/facilitator/events', { replace: true, state: { message: 'تم إنشاء الفعالية بنجاح.' } })
        }
      }
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors

      if (apiErrors) {
        const nextErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          nextErrors[fieldName] = messages[0]
        })
        setFieldErrors(nextErrors)
      }

      setFormError(requestError.response?.data?.message || 'تعذر حفظ الفعالية. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setSubmitLoading(false)
    }
  }

  return (
    <FacilitatorLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/facilitator/events">← العودة إلى فعالياتي</Link>
        <h1 className="mt-4 text-3xl font-extrabold text-wanas-plum">{isEditing ? 'تعديل الفعالية' : 'إنشاء فعالية'}</h1>

        {(loading || groupsLoading) && <p className="mt-6 rounded-2xl bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ تحميل البيانات…</p>}
        {!loading && !groupsLoading && error && (
          <div className="mt-6 rounded-2xl border border-[#E6B9B2] bg-[#FFF4F1] p-5 text-[#8F433C]" role="alert">{error}</div>
        )}
        {!loading && !groupsLoading && !error && !isEditing && groups.length === 0 && (
          <p className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-5 text-wanas-muted">لا توجد قروبات نشطة يمكنك إنشاء فعالية لها.</p>
        )}
        {!loading && !groupsLoading && !error && (isEditing || groups.length > 0) && (
          <form className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-5 sm:p-6" onSubmit={submitForm}>
            {isEditing && event?.group?.title && <p className="mb-5 text-sm text-wanas-muted">القروب: <span className="font-bold text-wanas-plum">{event.group.title}</span></p>}
            <div className="grid gap-4 sm:grid-cols-2">
              {!isEditing && (
                <label className="text-sm font-semibold text-wanas-plum">
                  القروب <span className="text-wanas-coral">*</span>
                  <select className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" name="groupId" value={form.groupId} onChange={changeField} required>
                    <option value="">اختر قروباً نشطاً</option>
                    {groups.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}
                  </select>
                  {fieldErrors.groupId && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.groupId}</span>}
                </label>
              )}
              <label className="text-sm font-semibold text-wanas-plum">
                عنوان الفعالية <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" name="title" value={form.title} onChange={changeField} maxLength={200} required />
                {fieldErrors.title && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.title}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                نوع المكان <span className="text-wanas-coral">*</span>
                <select className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" name="locationType" value={form.locationType} onChange={changeField} required>
                  <option value="online">عبر الإنترنت</option>
                  <option value="indoor">مكان داخلي</option>
                  <option value="outdoor">مكان خارجي</option>
                </select>
                {fieldErrors.locationType && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.locationType}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                تفاصيل المكان <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" name="locationDetails" value={form.locationDetails} onChange={changeField} maxLength={255} required />
                {fieldErrors.locationDetails && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.locationDetails}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                السعة <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" type="number" name="capacity" value={form.capacity} onChange={changeField} min={isEditing ? Math.max(1, Number(event?.attendees_count || 0)) : 1} step="1" required />
                {fieldErrors.capacity && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.capacity}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                بداية الفعالية <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" type="datetime-local" name="startsAt" value={form.startsAt} onChange={changeField} required />
                {fieldErrors.startsAt && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.startsAt}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                نهاية الفعالية <span className="text-wanas-coral">*</span>
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" type="datetime-local" name="endsAt" value={form.endsAt} onChange={changeField} required />
                {fieldErrors.endsAt && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.endsAt}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum">
                رابط صورة الغلاف
                <input className="mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink" name="coverImageUrl" value={form.coverImageUrl} onChange={changeField} />
                {fieldErrors.coverImageUrl && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.coverImageUrl}</span>}
              </label>
              <label className="text-sm font-semibold text-wanas-plum sm:col-span-2">
                الوصف
                <textarea className="mt-2 min-h-28 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal leading-7 text-wanas-ink" name="description" value={form.description} onChange={changeField} />
                {fieldErrors.description && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.description}</span>}
              </label>
            </div>

            {formError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-sm text-[#8F433C]" role="alert">{formError}</p>}
            <button className="mt-5 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={submitLoading || (!isEditing && groups.length === 0)}>
              {submitLoading ? 'جارٍ الحفظ…' : isEditing ? 'حفظ التعديلات' : 'إنشاء الفعالية'}
            </button>
          </form>
        )}
      </section>
    </FacilitatorLayout>
  )
}

export default FacilitatorEventFormPage
