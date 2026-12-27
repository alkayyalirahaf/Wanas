import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import FacilitatorLayout from '../components/layout/FacilitatorLayout.jsx'
import { setCredentials } from '../features/auth/authSlice.js'
import api from '../services/axios.js'

const roleLabels = {
  member: 'عضو',
  specialist: 'مختص',
  facilitator: 'ميسّر',
  admin: 'مسؤول',
}

const statusLabels = {
  Pending: 'قيد المراجعة',
  Active: 'نشط',
  Blocked: 'محظور',
  Rejected: 'مرفوض',
}

const emptyProfile = { name: '', email: '', phoneNumber: '', bio: '' }
const emptyPassword = { current_password: '', password: '', password_confirmation: '' }

function ProfilePage() {
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const isFacilitator = user?.role === 'facilitator'
  const ProfileLayout = isFacilitator ? FacilitatorLayout : PublicLayout

  const [profile, setProfile] = useState(emptyProfile)
  const [savedEmail, setSavedEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileFieldErrors, setProfileFieldErrors] = useState({})
  const [profileSuccess, setProfileSuccess] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [password, setPassword] = useState(emptyPassword)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({})
  const [passwordSuccess, setPasswordSuccess] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadProfile() {
      setLoading(true)
      setLoadError('')

      try {
        const response = await api.get('/profile')
        const account = response.data?.user

        if (!isCurrent) return

        if (!account) {
          setLoadError('تعذر تحميل بيانات الحساب.')
          return
        }

        const accountProfile = {
          name: account.name || '',
          email: account.email || '',
          phoneNumber: account.phoneNumber || '',
          bio: account.bio || '',
        }

        setProfile(accountProfile)
        setSavedEmail(accountProfile.email)
      } catch (requestError) {
        if (isCurrent) setLoadError(requestError.response?.data?.message || 'تعذر تحميل بيانات الحساب.')
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    loadProfile()

    return () => {
      isCurrent = false
    }
  }, [retryCount])

  function changeProfileField(event) {
    const { name, value } = event.target
    setProfile((currentProfile) => ({ ...currentProfile, [name]: value }))
    setProfileFieldErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
    setProfileError('')
    setProfileSuccess('')
  }

  function validateProfile() {
    const newErrors = {}

    if (!profile.name.trim()) newErrors.name = 'الاسم مطلوب.'
    if (profile.name.length > 100) newErrors.name = 'يجب ألا يتجاوز الاسم 100 حرف.'
    if (!profile.email.trim()) {
      newErrors.email = 'البريد الإلكتروني مطلوب.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
      newErrors.email = 'أدخل بريداً إلكترونياً صحيحاً.'
    }
    if (profile.phoneNumber.length > 20) newErrors.phoneNumber = 'يجب ألا يتجاوز رقم الهاتف 20 حرفاً.'
    if (profile.bio.length > 1000) newErrors.bio = 'يجب ألا تتجاوز النبذة 1000 حرف.'

    setProfileFieldErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function saveProfile(event) {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    if (!validateProfile()) return

    setSaving(true)

    try {
      const response = await api.put('/profile', profile)
      const updatedUser = response.data?.user

      if (updatedUser) {
        dispatch(setCredentials(updatedUser))
        const updatedProfile = {
          name: updatedUser.name || '',
          email: updatedUser.email || '',
          phoneNumber: updatedUser.phoneNumber || '',
          bio: updatedUser.bio || '',
        }
        setProfile(updatedProfile)
        setSavedEmail(updatedProfile.email)
      } else {
        setSavedEmail(profile.email)
      }

      const emailChanged = profile.email !== savedEmail
      const requiresEmailVerification = response.data?.message?.toLowerCase().includes('verify')

      if (emailChanged || requiresEmailVerification) {
        setProfileSuccess('تم تحديث الحساب. البريد الإلكتروني الجديد غير مؤكد بعد؛ يرجى إكمال التحقق قبل اعتباره موثقاً.')
      } else {
        setProfileSuccess(response.data?.message || 'تم تحديث بيانات الحساب بنجاح.')
      }
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors

      if (apiErrors) {
        const newErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          newErrors[fieldName] = messages[0]
        })
        setProfileFieldErrors(newErrors)
      }

      setProfileError(requestError.response?.data?.message || 'تعذر حفظ التغييرات. حاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  function changePasswordField(event) {
    const { name, value } = event.target
    setPassword((currentPassword) => ({ ...currentPassword, [name]: value }))
    setPasswordFieldErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
    setPasswordError('')
    setPasswordSuccess('')
  }

  function validatePassword() {
    const newErrors = {}

    if (!password.current_password) newErrors.current_password = 'كلمة المرور الحالية مطلوبة.'
    if (!password.password) {
      newErrors.password = 'كلمة المرور الجديدة مطلوبة.'
    } else if (password.password.length < 8) {
      newErrors.password = 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
    }
    if (!password.password_confirmation) {
      newErrors.password_confirmation = 'تأكيد كلمة المرور مطلوب.'
    } else if (password.password !== password.password_confirmation) {
      newErrors.password_confirmation = 'تأكيد كلمة المرور غير مطابق.'
    }

    setPasswordFieldErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function savePassword(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!validatePassword()) return

    setPasswordLoading(true)

    try {
      const response = await api.put('/profile/password', {
        current_password: password.current_password,
        password: password.password,
        password_confirmation: password.password_confirmation,
      })

      setPassword(emptyPassword)
      setPasswordFieldErrors({})
      setPasswordSuccess(response.data?.message || 'تم تحديث كلمة المرور بنجاح.')
    } catch (requestError) {
      const apiErrors = requestError.response?.data?.errors

      if (apiErrors) {
        const newErrors = {}
        Object.entries(apiErrors).forEach(([fieldName, messages]) => {
          newErrors[fieldName] = messages[0]
        })
        setPasswordFieldErrors(newErrors)
      }

      setPasswordError(requestError.response?.data?.message || 'تعذر تحديث كلمة المرور. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setPasswordLoading(false)
    }
  }

  return (
    <ProfileLayout>
      <main className={isFacilitator ? '' : 'min-h-[65vh] bg-wanas-cream px-4 py-10 text-wanas-ink sm:px-6 sm:py-14'}>
        <div className={isFacilitator ? '' : 'mx-auto max-w-3xl'}>
          {isFacilitator ? (
            <Link className="font-semibold text-wanas-lavender hover:text-wanas-plum" to="/facilitator/dashboard">العودة إلى لوحة الميسّر ←</Link>
          ) : (
            <Link className="font-semibold text-wanas-plum hover:text-wanas-coral" to="/">العودة إلى الصفحة الرئيسية ←</Link>
          )}
          <header className="mt-6">
            <p className="font-semibold text-wanas-coral">معلومات الحساب</p>
            <h1 className="mt-2 text-3xl font-extrabold text-wanas-plum">{isFacilitator ? 'معلومات حساب الميسّر' : 'حسابي'}</h1>
            <p className="mt-3 leading-7 text-wanas-muted">راجع معلوماتك الشخصية وحدّث البيانات المتاحة لحسابك.</p>
          </header>

          {loading && <p className="mt-7 rounded-2xl bg-white p-6 text-center text-wanas-muted" role="status">جارٍ تحميل بيانات الحساب…</p>}

          {!loading && loadError && !profile.name && (
            <section className="mt-7 rounded-2xl border border-[#E6B9B2] bg-white p-5 text-[#8F433C]" role="alert">
              <p>{loadError}</p>
              <button className="mt-3 font-bold underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>إعادة المحاولة</button>
            </section>
          )}

          {!loading && !loadError && (
            <>
              <section className="mt-7 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7">
                {profileError && <p className="mb-4 rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]" role="alert">{profileError}</p>}
                {profileSuccess && <p className="mb-4 rounded-xl bg-[#EEF3ED] p-3 leading-7 text-[#49654F]" role="status">{profileSuccess}</p>}

                <form className="space-y-4" onSubmit={saveProfile}>
                  <label className="block text-sm font-semibold text-wanas-plum">
                    الاسم
                    <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="name" type="text" required maxLength={100} autoComplete="name" value={profile.name} onChange={changeProfileField} />
                    {profileFieldErrors.name && <span className="mt-1 block text-xs text-red-700" role="alert">{profileFieldErrors.name}</span>}
                  </label>
                  <label className="block text-sm font-semibold text-wanas-plum">
                    البريد الإلكتروني
                    <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="email" dir="ltr" type="email" required maxLength={255} autoComplete="email" value={profile.email} onChange={changeProfileField} />
                    {profileFieldErrors.email && <span className="mt-1 block text-xs text-red-700" role="alert">{profileFieldErrors.email}</span>}
                  </label>
                  <label className="block text-sm font-semibold text-wanas-plum">
                    رقم الهاتف
                    <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="phoneNumber" dir="ltr" type="tel" maxLength={20} autoComplete="tel" value={profile.phoneNumber} onChange={changeProfileField} />
                    {profileFieldErrors.phoneNumber && <span className="mt-1 block text-xs text-red-700" role="alert">{profileFieldErrors.phoneNumber}</span>}
                  </label>
                  <label className="block text-sm font-semibold text-wanas-plum">
                    نبذة عنك
                    <textarea className="mt-2 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-2 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="bio" rows={4} maxLength={1000} value={profile.bio} onChange={changeProfileField} placeholder="اكتب نبذة قصيرة عنك" />
                    {profileFieldErrors.bio && <span className="mt-1 block text-xs text-red-700" role="alert">{profileFieldErrors.bio}</span>}
                  </label>
                  <button className="min-h-11 w-full rounded-lg bg-wanas-plum px-4 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={saving}>
                    {saving ? 'جارٍ حفظ التغييرات…' : 'حفظ التغييرات'}
                  </button>
                </form>

                <dl className="mt-6 grid gap-3 border-t border-wanas-line pt-5 sm:grid-cols-2">
                  <div><dt className="text-sm text-wanas-muted">نوع الحساب</dt><dd className="mt-1 font-semibold text-wanas-plum">{roleLabels[user?.role] || 'مستخدم'}</dd></div>
                  <div><dt className="text-sm text-wanas-muted">حالة الحساب</dt><dd className="mt-1 font-semibold text-wanas-plum">{statusLabels[user?.status] || 'غير محددة'}</dd></div>
                </dl>
              </section>

              {isFacilitator && (
                <section className="mt-6 rounded-2xl border border-wanas-line bg-white p-5 sm:p-7">
                  <h2 className="text-2xl font-bold text-wanas-plum">تغيير كلمة المرور</h2>
                  <p className="mt-2 text-sm leading-6 text-wanas-muted">أدخل كلمة المرور الحالية ثم اختر كلمة مرور جديدة.</p>
                  {passwordError && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]" role="alert">{passwordError}</p>}
                  {passwordSuccess && <p className="mt-4 rounded-xl bg-[#EEF3ED] p-3 text-[#49654F]" role="status">{passwordSuccess}</p>}

                  <form className="mt-5 space-y-4" onSubmit={savePassword}>
                    <label className="block text-sm font-semibold text-wanas-plum">
                      كلمة المرور الحالية
                      <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="current_password" type="password" autoComplete="current-password" value={password.current_password} onChange={changePasswordField} required />
                      {passwordFieldErrors.current_password && <span className="mt-1 block text-xs text-red-700" role="alert">{passwordFieldErrors.current_password}</span>}
                    </label>
                    <label className="block text-sm font-semibold text-wanas-plum">
                      كلمة المرور الجديدة
                      <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="password" type="password" autoComplete="new-password" value={password.password} onChange={changePasswordField} required minLength={8} />
                      {passwordFieldErrors.password && <span className="mt-1 block text-xs text-red-700" role="alert">{passwordFieldErrors.password}</span>}
                    </label>
                    <label className="block text-sm font-semibold text-wanas-plum">
                      تأكيد كلمة المرور الجديدة
                      <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 text-wanas-ink focus:border-wanas-coral focus:outline-none" name="password_confirmation" type="password" autoComplete="new-password" value={password.password_confirmation} onChange={changePasswordField} required />
                      {passwordFieldErrors.password_confirmation && <span className="mt-1 block text-xs text-red-700" role="alert">{passwordFieldErrors.password_confirmation}</span>}
                    </label>
                    <button className="min-h-11 w-full rounded-lg bg-wanas-plum px-4 font-bold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={passwordLoading}>
                      {passwordLoading ? 'جارٍ تحديث كلمة المرور…' : 'تحديث كلمة المرور'}
                    </button>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </ProfileLayout>
  )
}

export default ProfilePage
