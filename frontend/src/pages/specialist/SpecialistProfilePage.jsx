import { useEffect, useState } from 'react'
import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import api from '../../services/axios.js'

const emptyProfile = {
  specialty: '',
  bio: '',
  price: '',
  city: '',
  address: '',
  supportsClinic: true,
  supportsOnline: false,
}

const statusLabels = {
  pending: 'قيد المراجعة',
  active: 'نشط',
  rejected: 'مرفوض',
}

function getProfileValues(specialist) {
  return {
    specialty: specialist.specialty || '',
    bio: specialist.bio || '',
    price: specialist.price ?? '',
    city: specialist.city || '',
    address: specialist.address || '',
    supportsClinic: specialist.supportsClinic ?? true,
    supportsOnline: specialist.supportsOnline ?? false,
  }
}

function SpecialistProfilePage() {
  const [specialist, setSpecialist] = useState(null)
  const [formValues, setFormValues] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadProfile() {
      setLoading(true)
      setLoadError('')
      setNotFound(false)

      try {
        const response = await api.get('/specialist/profile')
        const profile = response.data?.specialist

        if (!isCurrent) return

        if (!profile) {
          setLoadError('لم تصل بيانات الملف المهني من الخادم.')
          return
        }

        setSpecialist(profile)
        setFormValues(getProfileValues(profile))
      } catch (requestError) {
        if (!isCurrent) return

        if (requestError.response?.status === 404) {
          setNotFound(true)
        } else {
          setLoadError(requestError.response?.data?.message || 'تعذر تحميل الملف المهني حالياً.')
        }
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadProfile()

    return () => {
      isCurrent = false
    }
  }, [retryCount, refreshCount])

  function changeField(event) {
    const { name, value, type, checked } = event.target
    setFormValues({ ...formValues, [name]: type === 'checkbox' ? checked : value })
    setFieldErrors({ ...fieldErrors, [name]: '', ...(type === 'checkbox' ? { supportsClinic: '', supportsOnline: '', address: '' } : {}) })
    setSaveError('')
    setSuccessMessage('')
  }

  function validateForm() {
    const errors = {}

    if (!formValues.specialty.trim()) errors.specialty = 'التخصص مطلوب.'
    if (!formValues.bio.trim()) errors.bio = 'النبذة المهنية مطلوبة.'
    if (String(formValues.price).trim() === '') {
      errors.price = 'سعر الجلسة مطلوب.'
    } else if (Number.isNaN(Number(formValues.price)) || Number(formValues.price) < 0) {
      errors.price = 'أدخل سعراً رقمياً يساوي صفراً أو أكثر.'
    }
    if (!formValues.city.trim()) errors.city = 'المدينة مطلوبة.'
    if (formValues.supportsClinic && !formValues.address.trim()) errors.address = 'العنوان مطلوب للاستشارات في العيادة.'
    if (!formValues.supportsClinic && !formValues.supportsOnline) errors.supportsClinic = 'اختر نوع استشارة واحدًا على الأقل.'

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaveError('')
    setSuccessMessage('')

    if (!validateForm()) return

    setSaving(true)
    const profileData = {
      specialty: formValues.specialty,
      bio: formValues.bio,
      price: Number(formValues.price),
      city: formValues.city,
      address: formValues.address,
      supportsClinic: formValues.supportsClinic,
      supportsOnline: formValues.supportsOnline,
    }

    try {
      const response = await api.put('/specialist/profile', profileData)
      const updatedSpecialist = response.data?.specialist

      if (updatedSpecialist) {
        setSpecialist(updatedSpecialist)
        setFormValues(getProfileValues(updatedSpecialist))
      } else {
        setRefreshCount((count) => count + 1)
      }

      setFieldErrors({})
      setSuccessMessage(response.data?.message || 'تم تحديث الملف المهني بنجاح.')
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors
      if (apiErrors) {
        const nextFieldErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          nextFieldErrors[fieldName] = Array.isArray(messages) ? messages[0] : messages
        })
        setFieldErrors(nextFieldErrors)
      }

      setSaveError(requestError.response?.data?.message || 'تعذر حفظ الملف المهني. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  const inputClassName = 'mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none'

  return (
    <SpecialistLayout>
      <div>
        <p className="font-semibold text-wanas-coral">بياناتك المهنية</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">الملف المهني</h1>
        <p className="mt-2 leading-7 text-wanas-muted">راجع معلومات ملفك المهني وحدّثها عند الحاجة.</p>

        {loading && <p className="mt-5 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل الملف المهني…</p>}

        {!loading && notFound && (
          <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-6" role="alert">
            <h2 className="text-lg font-bold text-wanas-plum">لا يوجد ملف مهني لهذا الحساب</h2>
            <p className="mt-2 leading-7 text-wanas-muted">لم يعثر الخادم على ملف Specialist مرتبط بحسابك.</p>
          </section>
        )}

        {!loading && loadError && !notFound && (
          <section className="mt-5 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
            <p>{loadError}</p>
            <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>
              إعادة المحاولة
            </button>
          </section>
        )}

        {!loading && specialist && !notFound && !loadError && (
          <>
            <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7" aria-labelledby="specialist-profile-status">
              <p className="text-sm font-semibold text-wanas-muted">حالة الملف المهني</p>
              <h2 id="specialist-profile-status" className="mt-2 text-xl font-extrabold text-wanas-plum">
                {statusLabels[specialist.status] || 'الحالة غير محددة'}
              </h2>
            </section>

            <section className="mt-5 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7">
              <h2 className="text-xl font-extrabold text-wanas-plum">تعديل المعلومات المهنية</h2>
              {saveError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]" role="alert">{saveError}</p>}
              {successMessage && <p className="mt-4 rounded-xl border border-[#C9D8C9] bg-[#F5F8F3] p-3 text-[#49654F]" role="status">{successMessage}</p>}

              <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
                <label className="block text-sm font-semibold text-wanas-plum">
                  التخصص
                  <input
                    className={inputClassName}
                    name="specialty"
                    type="text"
                    required
                    maxLength={100}
                    value={formValues.specialty}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors.specialty)}
                  />
                  {fieldErrors.specialty && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.specialty}</span>}
                </label>

                <label className="block text-sm font-semibold text-wanas-plum">
                  سعر الجلسة
                  <input
                    className={inputClassName}
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formValues.price}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors.price)}
                  />
                  {fieldErrors.price && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.price}</span>}
                </label>

                <label className="block text-sm font-semibold text-wanas-plum">
                  المدينة
                  <input
                    className={inputClassName}
                    name="city"
                    type="text"
                    required
                    maxLength={100}
                    value={formValues.city}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors.city)}
                  />
                  {fieldErrors.city && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.city}</span>}
                </label>

                <label className="block text-sm font-semibold text-wanas-plum">
                  العنوان
                  <input
                    className={inputClassName}
                    name="address"
                    type="text"
                    required={formValues.supportsClinic}
                    maxLength={255}
                    value={formValues.address}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors.address)}
                  />
                  {fieldErrors.address && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.address}</span>}
                </label>

                <fieldset className="rounded-xl border border-wanas-beige p-4 sm:col-span-2">
                  <legend className="px-2 text-sm font-semibold text-wanas-plum">أنواع الاستشارات المتاحة</legend>
                  <div className="flex flex-wrap gap-5">
                    <label className="flex items-center gap-2 font-semibold text-wanas-plum">
                      <input type="checkbox" name="supportsClinic" checked={formValues.supportsClinic} onChange={changeField} className="size-4 accent-wanas-plum" />
                      في العيادة
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-wanas-plum">
                      <input type="checkbox" name="supportsOnline" checked={formValues.supportsOnline} onChange={changeField} className="size-4 accent-wanas-plum" />
                      عبر الإنترنت
                    </label>
                  </div>
                  {(fieldErrors.supportsClinic || fieldErrors.supportsOnline) && <p className="mt-2 text-sm text-red-700" role="alert">{fieldErrors.supportsClinic || fieldErrors.supportsOnline}</p>}
                </fieldset>

                <label className="block text-sm font-semibold text-wanas-plum sm:col-span-2">
                  النبذة المهنية
                  <textarea
                    className="mt-2 min-h-32 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-2 text-wanas-ink focus:border-wanas-coral focus:outline-none"
                    name="bio"
                    required
                    value={formValues.bio}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors.bio)}
                  />
                  {fieldErrors.bio && <span className="mt-1 block text-xs text-red-700" role="alert">{fieldErrors.bio}</span>}
                </label>

                <button
                  className="min-h-11 rounded-lg bg-wanas-plum px-5 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? 'جارٍ حفظ التغييرات…' : 'حفظ الملف المهني'}
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </SpecialistLayout>
  )
}

export default SpecialistProfilePage
