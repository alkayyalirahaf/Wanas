import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'

const emptyForm = {
  startTime: '',
  endTime: '',
}

function getDateTimeLocal(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function formatSlotDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'تاريخ غير صالح'

  return new Intl.DateTimeFormat('ar-JO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getValidationErrors(requestError) {
  const apiErrors = requestError.response?.data?.errors
  if (!apiErrors) return {}

  const fieldErrors = {}
  Object.entries(apiErrors).forEach(([fieldName, messages]) => {
    fieldErrors[fieldName] = Array.isArray(messages) ? messages[0] : messages
  })

  return fieldErrors
}

function getActionError(requestError, fallbackMessage) {
  const message = requestError.response?.data?.message || ''

  if (requestError.response?.status === 422) {
    if (message.toLowerCase().includes('overlap')) {
      return 'يتداخل هذا الموعد مع موعد آخر. اختر وقتاً مختلفاً.'
    }

    if (message.toLowerCase().includes('booked')) {
      return 'لا يمكن تعديل أو حذف موعد محجوز.'
    }
  }

  return message || fallbackMessage
}

function SpecialistAvailabilityPage() {
  const user = useSelector((state) => state.auth.user)
  const accountStatus = String(user?.status || '').toLowerCase()
  const canCreateSlots = accountStatus === 'active' || accountStatus === 'approved'
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [formMode, setFormMode] = useState('')
  const [editingSlotId, setEditingSlotId] = useState(null)
  const [formValues, setFormValues] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingSlotId, setDeletingSlotId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadSlots() {
      setLoading(true)
      setLoadError('')

      try {
        const response = await api.get('/specialist/slots')
        if (isCurrent) {
          setSlots(Array.isArray(response.data?.slots) ? response.data.slots : [])
        }
      } catch (requestError) {
        if (isCurrent) {
          setLoadError(requestError.response?.data?.message || 'تعذر تحميل المواعيد حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadSlots()

    return () => {
      isCurrent = false
    }
  }, [retryCount, refreshCount])

  function openCreateForm() {
    if (!canCreateSlots) return

    setFormMode('create')
    setEditingSlotId(null)
    setFormValues(emptyForm)
    setFormErrors({})
    setFormError('')
    setActionError('')
    setMessage('')
  }

  function openEditForm(slot) {
    if (slot.isBooked) return

    setFormMode('edit')
    setEditingSlotId(slot.id)
    setFormValues({
      startTime: getDateTimeLocal(slot.startTime),
      endTime: getDateTimeLocal(slot.endTime),
    })
    setFormErrors({})
    setFormError('')
    setActionError('')
    setMessage('')
  }

  function closeForm() {
    if (saving) return

    setFormMode('')
    setEditingSlotId(null)
    setFormValues(emptyForm)
    setFormErrors({})
    setFormError('')
    setActionError('')
  }

  function changeFormField(event) {
    const { name, value } = event.target
    setFormValues({ ...formValues, [name]: value })
    setFormErrors({ ...formErrors, [name]: '' })
    setFormError('')
  }

  function validateForm() {
    const errors = {}

    if (!formValues.startTime) {
      errors.startTime = 'وقت البداية مطلوب.'
    } else if (new Date(formValues.startTime).getTime() <= Date.now()) {
      errors.startTime = 'يجب أن يكون وقت البداية في المستقبل.'
    }

    if (!formValues.endTime) {
      errors.endTime = 'وقت النهاية مطلوب.'
    } else if (
      formValues.startTime
      && new Date(formValues.endTime).getTime() <= new Date(formValues.startTime).getTime()
    ) {
      errors.endTime = 'يجب أن يكون وقت النهاية بعد وقت البداية.'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function saveSlot(event) {
    event.preventDefault()
    setFormError('')
    setMessage('')

    if (formMode === 'create' && !canCreateSlots) {
      setFormError('إضافة المواعيد متاحة بعد تفعيل حساب الأخصائي.')
      return
    }

    if (!validateForm()) return

    setSaving(true)
    const slotData = {
      startTime: new Date(formValues.startTime).toISOString(),
      endTime: new Date(formValues.endTime).toISOString(),
    }

    try {
      if (formMode === 'edit') {
        await api.put(`/specialist/slots/${editingSlotId}`, slotData)
        setMessage('تم تحديث الموعد بنجاح.')
      } else {
        await api.post('/specialist/slots', slotData)
        setMessage('تمت إضافة الموعد بنجاح.')
      }

      setFormMode('')
      setEditingSlotId(null)
      setFormValues(emptyForm)
      setFormErrors({})
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      setFormErrors(getValidationErrors(requestError))
      setFormError(getActionError(requestError, 'تعذر حفظ الموعد. تحقق من البيانات وحاول مرة أخرى.'))
    } finally {
      setSaving(false)
    }
  }

  async function deleteSlot(slot) {
    if (slot.isBooked || deletingSlotId !== null) return

    const confirmed = window.confirm('هل أنت متأكد من حذف هذا الموعد؟')
    if (!confirmed) return

    setDeletingSlotId(slot.id)
    setMessage('')
    setActionError('')

    try {
      await api.delete(`/specialist/slots/${slot.id}`)
      setMessage('تم حذف الموعد بنجاح.')
      setRefreshCount((count) => count + 1)
    } catch (requestError) {
      setActionError(getActionError(requestError, 'تعذر حذف الموعد. حاول مرة أخرى.'))
    } finally {
      setDeletingSlotId(null)
    }
  }

  const inputClassName = 'mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none'

  return (
    <SpecialistLayout>
      <div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-semibold text-wanas-coral">تنظيم جدولك</p>
            <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">المواعيد المتاحة</h1>
            <p className="mt-2 leading-7 text-wanas-muted">أضف مواعيدك القادمة أو عدّل المواعيد غير المحجوزة.</p>
          </div>
          <button
            className="min-h-11 rounded-lg bg-wanas-plum px-5 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={openCreateForm}
            disabled={!canCreateSlots || saving || deletingSlotId !== null}
          >
            إضافة موعد
          </button>
        </div>

        {!canCreateSlots && (
          <p className="mt-3 text-sm text-wanas-muted" role="note">
            إضافة المواعيد متاحة بعد تفعيل حساب الأخصائي.
          </p>
        )}

        {message && (
          <p className="mt-5 rounded-xl border border-[#C9D8C9] bg-[#F5F8F3] p-4 text-[#49654F]" role="status">
            {message}
          </p>
        )}

        {actionError && <p className="mt-5 rounded-xl border border-[#E6B9B2] bg-white p-4 text-[#8F433C]" role="alert">{actionError}</p>}

        {formMode && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7" aria-labelledby="slot-form-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="slot-form-title" className="text-xl font-extrabold text-wanas-plum">
                {formMode === 'edit' ? 'تعديل الموعد' : 'إضافة موعد'}
              </h2>
              <button
                className="rounded-lg px-3 py-2 text-sm font-semibold text-wanas-plum hover:bg-wanas-cream disabled:opacity-50"
                type="button"
                onClick={closeForm}
                disabled={saving}
              >
                إغلاق
              </button>
            </div>

            {formError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]" role="alert">{formError}</p>}

            <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={saveSlot}>
              <label className="block text-sm font-semibold text-wanas-plum">
                وقت البداية
                <input
                  className={inputClassName}
                  name="startTime"
                  type="datetime-local"
                  required
                  min={getDateTimeLocal(new Date())}
                  value={formValues.startTime}
                  onChange={changeFormField}
                  aria-invalid={Boolean(formErrors.startTime)}
                />
                {formErrors.startTime && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.startTime}</span>}
              </label>

              <label className="block text-sm font-semibold text-wanas-plum">
                وقت النهاية
                <input
                  className={inputClassName}
                  name="endTime"
                  type="datetime-local"
                  required
                  min={formValues.startTime || getDateTimeLocal(new Date())}
                  value={formValues.endTime}
                  onChange={changeFormField}
                  aria-invalid={Boolean(formErrors.endTime)}
                />
                {formErrors.endTime && <span className="mt-1 block text-xs text-red-700" role="alert">{formErrors.endTime}</span>}
              </label>

              <button
                className="min-h-11 rounded-lg bg-wanas-plum px-5 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
                type="submit"
                disabled={saving}
              >
                {saving ? 'جارٍ حفظ الموعد…' : formMode === 'edit' ? 'حفظ التعديل' : 'إضافة الموعد'}
              </button>
            </form>
          </section>
        )}

        {loading && <p className="mt-5 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل المواعيد…</p>}

        {!loading && loadError && (
          <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
            <p>{loadError}</p>
            <button
              className="mt-3 font-bold underline"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              إعادة المحاولة
            </button>
          </section>
        )}

        {!loading && !loadError && slots.length === 0 && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-wanas-plum">لا توجد مواعيد بعد</h2>
            <p className="mt-2 text-wanas-muted">أضف موعداً ليظهر في هذه القائمة.</p>
          </section>
        )}

        {!loading && !loadError && slots.length > 0 && (
          <section className="mt-5 grid gap-4 md:grid-cols-2" aria-label="قائمة المواعيد">
            {slots.map((slot) => (
              <article className="rounded-2xl border border-wanas-line bg-white p-5 shadow-sm" key={slot.id}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-wanas-plum">موعد #{slot.id}</h2>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${slot.isBooked ? 'bg-[#FFF0ED] text-[#8F433C]' : 'bg-[#F1F4EF] text-[#49654F]'}`}>
                    {slot.isBooked ? 'محجوز' : 'متاح'}
                  </span>
                </div>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">يبدأ</dt>
                    <dd className="mt-1 font-semibold text-wanas-ink">{formatSlotDate(slot.startTime)}</dd>
                  </div>
                  <div className="rounded-xl bg-wanas-cream p-3">
                    <dt className="text-xs text-wanas-muted">ينتهي</dt>
                    <dd className="mt-1 font-semibold text-wanas-ink">{formatSlotDate(slot.endTime)}</dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-wanas-line pt-4">
                  <button
                    className="min-h-10 rounded-lg border border-wanas-lavender px-4 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                    onClick={() => openEditForm(slot)}
                    disabled={slot.isBooked || saving || deletingSlotId !== null}
                  >
                    تعديل
                  </button>
                  <button
                    className="min-h-10 rounded-lg border border-[#E6B9B2] px-4 text-sm font-bold text-[#8F433C] hover:bg-[#FFF8F6] disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                    onClick={() => deleteSlot(slot)}
                    disabled={slot.isBooked || saving || deletingSlotId !== null}
                  >
                    {deletingSlotId === slot.id ? 'جارٍ الحذف…' : 'حذف'}
                  </button>
                  {slot.isBooked && <p className="self-center text-xs text-wanas-muted">لا يمكن تعديل الموعد المحجوز أو حذفه.</p>}
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </SpecialistLayout>
  )
}

export default SpecialistAvailabilityPage
