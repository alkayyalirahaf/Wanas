import { useEffect, useState } from 'react'
import axiosInstance from '../api/axiosInstance'
import FormMessage from '../components/FormMessage'
import { getApiError } from '../components/apiMessages'
import AuthLayout from '../layouts/AuthLayout'
import { useAuth } from '../context/authState'

const roleLabels = { member: 'عضو', specialist: 'مختص', facilitator: 'ميسّر', admin: 'مسؤول' }
const statusLabels = { Pending: 'قيد المراجعة', Active: 'نشط', Blocked: 'محظور', Rejected: 'مرفوض' }

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const [profile, setProfile] = useState({ name: '', email: '', phoneNumber: '', bio: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let isCurrent = true

    axiosInstance.get('/profile')
      .then((response) => {
        if (!isCurrent) return
        const account = response.data?.user
        if (!account) throw new Error('تعذر تحميل بيانات الملف الشخصي.')
        setProfile({
          name: account.name || '',
          email: account.email || '',
          phoneNumber: account.phoneNumber || '',
          bio: account.bio || '',
        })
        setError('')
      })
      .catch((requestError) => { if (isCurrent) setError(getApiError(requestError)) })
      .finally(() => { if (isCurrent) setLoading(false) })

    return () => { isCurrent = false }
  }, [reloadKey])

  function handleChange(event) {
    const { name, value } = event.target
    setProfile((current) => ({ ...current, [name]: value }))
    setError('')
    setSuccess('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (saving) return

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const response = await axiosInstance.put('/profile', profile)
      const updatedAccount = response.data?.user
      if (updatedAccount) {
        updateUser(updatedAccount)
        setProfile({
          name: updatedAccount.name || '',
          email: updatedAccount.email || '',
          phoneNumber: updatedAccount.phoneNumber || '',
          bio: updatedAccount.bio || '',
        })
      }
      setSuccess(response.data?.message === 'Profile updated. Please verify your new email address.'
        ? 'تم تحديث الملف الشخصي. يرجى التحقق من بريدك الإلكتروني الجديد.'
        : 'تم تحديث الملف الشخصي بنجاح.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AuthLayout eyebrow="حدّث معلوماتك بالطريقة التي تناسبك.">
      <div className="form-heading">
        <span className="eyebrow">ملفي الشخصي</span>
        <h2>حسابي</h2>
        <p>راجع معلوماتك الشخصية وحدّث البيانات المتاحة لحسابك.</p>
      </div>

      {loading ? (
        <p className="form-message" role="status">جارٍ تحميل بيانات الملف الشخصي…</p>
      ) : error && !profile.name ? (
        <>
          <FormMessage>{error}</FormMessage>
          <button className="secondary-button full-button" type="button" onClick={() => { setLoading(true); setReloadKey((current) => current + 1) }}>إعادة المحاولة</button>
        </>
      ) : (
        <>
          <FormMessage>{error}</FormMessage>
          <FormMessage type="success">{success}</FormMessage>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label>الاسم<input name="name" type="text" required maxLength={100} autoComplete="name" value={profile.name} onChange={handleChange} /></label>
            <label>البريد الإلكتروني<input name="email" dir="ltr" type="email" required maxLength={255} autoComplete="email" value={profile.email} onChange={handleChange} /></label>
            <label>رقم الهاتف<input name="phoneNumber" dir="ltr" type="tel" maxLength={20} autoComplete="tel" value={profile.phoneNumber} onChange={handleChange} /></label>
            <label>نبذة عنك<textarea name="bio" rows={4} maxLength={1000} value={profile.bio} onChange={handleChange} placeholder="اكتب نبذة قصيرة عنك" /></label>
            <button className="primary-button" type="submit" disabled={saving}>{saving ? 'جارٍ حفظ التغييرات…' : 'حفظ التغييرات'}<span aria-hidden="true">←</span></button>
          </form>
          <div className="account-details">
            <div><span>نوع الحساب</span><strong>{roleLabels[user?.role] || 'مستخدم'}</strong></div>
            <div><span>حالة الحساب</span><strong>{statusLabels[user?.status] || 'غير محددة'}</strong></div>
          </div>
        </>
      )}
    </AuthLayout>
  )
}
