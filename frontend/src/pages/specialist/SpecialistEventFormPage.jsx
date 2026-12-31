import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'

const emptyForm = {
  title: '',
  description: '',
  locationType: 'online',
  locationDetails: '',
  capacity: '',
  startsAt: '',
  endsAt: '',
  coverImageUrl: '',
}

function SpecialistEventFormPage() {
  const navigate = useNavigate()
  const user = useSelector((state) => state.auth.user)
  const accountStatus = String(user?.status || '').toLowerCase()
  const canCreateEvents = accountStatus === 'active' || accountStatus === 'approved'
  const [form, setForm] = useState(emptyForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function changeField(event) {
    const { name, value } = event.target
    setForm((currentForm) => ({ ...currentForm, [name]: value }))
  }

  function validateForm() {
    const nextErrors = {}
    const startTime = new Date(form.startsAt).getTime()
    const endTime = new Date(form.endsAt).getTime()

    if (!form.title.trim()) {
      nextErrors.title = 'عنوان الفعالية مطلوب.'
    } else if (form.title.length > 200) {
      nextErrors.title = 'يجب ألا يتجاوز العنوان 200 حرف.'
    }

    if (!['online', 'indoor', 'outdoor'].includes(form.locationType)) {
      nextErrors.locationType = 'اختر نوع المكان.'
    }

    if (!form.locationDetails.trim()) {
      nextErrors.locationDetails = 'تفاصيل المكان مطلوبة.'
    } else if (form.locationDetails.length > 255) {
      nextErrors.locationDetails = 'يجب ألا تتجاوز تفاصيل المكان 255 حرفاً.'
    }

    const capacityNumber = Number(form.capacity)
    if (!Number.isInteger(capacityNumber) || capacityNumber < 1) {
      nextErrors.capacity = 'أدخل سعة صحيحة لا تقل عن شخص واحد.'
    }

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

    if (form.coverImageUrl.length > 255) {
      nextErrors.coverImageUrl = 'يجب ألا يتجاوز رابط الصورة 255 حرفاً.'
    } else if (
      form.coverImageUrl &&
      !/^\/images\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:avif|gif|jpe?g|png|webp)$/i.test(form.coverImageUrl)
    ) {
      try {
        const coverUrl = new URL(form.coverImageUrl)
        if (!['http:', 'https:'].includes(coverUrl.protocol) || !coverUrl.hostname) {
          nextErrors.coverImageUrl = 'أدخل رابط صورة صالحاً يبدأ بـ http أو https.'
        }
      } catch {
        nextErrors.coverImageUrl = 'أدخل مسار صورة ضمن /images/ أو رابطاً صالحاً يبدأ بـ http أو https.'
      }
    }

    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitForm(event) {
    event.preventDefault()

    if (submitting) return

    setFormError('')
    setFieldErrors({})

    if (!canCreateEvents) {
      setFormError('إنشاء الفعاليات متاح بعد تفعيل حساب الأخصائي.')
      return
    }

    if (!validateForm()) return

    setSubmitting(true)

    const payload = {
      title: form.title.trim(),
      description: form.description,
      locationType: form.locationType,
      locationDetails: form.locationDetails.trim(),
      capacity: Number(form.capacity),
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      coverImageUrl: form.coverImageUrl.trim(),
    }

    try {
      await api.post('/specialist/events', payload)
      navigate('/specialist/events', {
        replace: true,
        state: { successMessage: 'تم إنشاء الفعالية ونشرها بنجاح.' },
      })
    } catch (requestError) {
      const statusCode = requestError.response?.status
      const apiErrors = requestError.response?.data?.errors

      if (statusCode === 422 && apiErrors) {
        const nextErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          nextErrors[fieldName] = messages[0]
        })
        setFieldErrors(nextErrors)
        setFormError('يرجى مراجعة البيانات الموضحة في النموذج.')
      } else if (statusCode === 401) {
        setFormError('انتهت جلسة تسجيل الدخول. سجّل الدخول مجدداً ثم حاول.')
      } else if (statusCode === 403) {
        const apiMessage = requestError.response?.data?.message || ''

        if (apiMessage.toLowerCase().includes('active specialists')) {
          setFormError('يجب تفعيل الملف المهني للأخصائي قبل إنشاء الفعاليات.')
        } else {
          setFormError('لا تملك صلاحية إنشاء فعالية.')
        }
      } else {
        setFormError('تعذر إنشاء الفعالية حالياً. تحقق من اتصالك وحاول مرة أخرى.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const inputClassName = 'mt-2 w-full rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink focus:border-wanas-coral focus:outline-none'

  return (
    <SpecialistLayout>
      <section className="rounded-3xl border border-wanas-line bg-white p-5 shadow-sm sm:p-8">
        <Link className="font-bold text-wanas-lavender hover:text-wanas-plum" to="/specialist/events">
          ← العودة إلى فعالياتي
        </Link>
        <p className="mt-5 font-semibold text-wanas-coral">فعالياتك المستقلة</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">إنشاء فعالية جديدة</h1>
        <p className="mt-3 leading-7 text-wanas-muted">ستُنشر الفعالية بعد إنشائها لتكون متاحة للحضور.</p>
        {!canCreateEvents && (
          <p className="mt-4 rounded-xl border border-[#E7C99B] bg-[#FFF8EC] p-4 text-sm leading-6 text-[#795A27]" role="status">
            إنشاء الفعاليات متاح بعد تفعيل حساب الأخصائي.
          </p>
        )}

        <form className="mt-6 rounded-2xl border border-wanas-line bg-wanas-cream p-5 sm:p-6" onSubmit={submitForm}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-wanas-plum">
              عنوان الفعالية <span className="text-wanas-coral">(مطلوب)</span>
              <input className={inputClassName} name="title" value={form.title} onChange={changeField} maxLength={200} required />
              {fieldErrors.title && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.title}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              نوع المكان <span className="text-wanas-coral">(مطلوب)</span>
              <select className={inputClassName} name="locationType" value={form.locationType} onChange={changeField} required>
                <option value="online">عبر الإنترنت</option>
                <option value="indoor">مكان داخلي</option>
                <option value="outdoor">مكان خارجي</option>
              </select>
              {fieldErrors.locationType && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.locationType}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              تفاصيل المكان <span className="text-wanas-coral">(مطلوب)</span>
              <input className={inputClassName} name="locationDetails" value={form.locationDetails} onChange={changeField} maxLength={255} required />
              {fieldErrors.locationDetails && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.locationDetails}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              السعة <span className="text-wanas-coral">(مطلوب)</span>
              <input className={inputClassName} type="number" name="capacity" value={form.capacity} onChange={changeField} min="1" step="1" required />
              {fieldErrors.capacity && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.capacity}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              بداية الفعالية <span className="text-wanas-coral">(مطلوب)</span>
              <input className={inputClassName} type="datetime-local" name="startsAt" value={form.startsAt} onChange={changeField} required />
              {fieldErrors.startsAt && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.startsAt}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              نهاية الفعالية <span className="text-wanas-coral">(مطلوب)</span>
              <input className={inputClassName} type="datetime-local" name="endsAt" value={form.endsAt} onChange={changeField} required />
              {fieldErrors.endsAt && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.endsAt}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum">
              مسار أو رابط صورة الغلاف <span className="text-wanas-muted">(اختياري)</span>
              <input className={inputClassName} type="text" inputMode="url" name="coverImageUrl" value={form.coverImageUrl} onChange={changeField} maxLength={255} placeholder="/images/example.jpg" />
              {fieldErrors.coverImageUrl && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.coverImageUrl}</span>}
            </label>

            <label className="text-sm font-semibold text-wanas-plum sm:col-span-2">
              الوصف <span className="text-wanas-muted">(اختياري)</span>
              <textarea className={`${inputClassName} min-h-28 leading-7`} name="description" value={form.description} onChange={changeField} />
              {fieldErrors.description && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.description}</span>}
            </label>
          </div>

          {formError && <p className="mt-5 rounded-xl bg-[#FFF4F1] p-4 text-sm text-[#8F433C]" role="alert">{formError}</p>}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              className="min-h-11 rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={!canCreateEvents || submitting}
            >
              {submitting ? 'جارٍ إنشاء الفعالية…' : 'إنشاء الفعالية'}
            </button>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-wanas-lavender px-5 py-3 font-bold text-wanas-plum hover:border-wanas-coral"
              to="/specialist/events"
            >
              إلغاء والعودة
            </Link>
          </div>
        </form>
      </section>
    </SpecialistLayout>
  )
}

export default SpecialistEventFormPage
