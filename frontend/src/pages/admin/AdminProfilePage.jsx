import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import api from '../../services/axios.js'
import { setCredentials } from '../../features/auth/authSlice.js'
import AdminLayout from '../../components/admin/AdminLayout.jsx'

const blankPassword = { current_password: '', password: '', password_confirmation: '' }

function AdminProfilePage() {
  const dispatch = useDispatch()
  const [profile, setProfile] = useState({ name: '', email: '', phoneNumber: '', bio: '' })
  const [password, setPassword] = useState(blankPassword)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true); setError('')
      try { const response = await api.get('/profile'); if (active) setProfile({ name: response.data?.user?.name || '', email: response.data?.user?.email || '', phoneNumber: response.data?.user?.phoneNumber || '', bio: response.data?.user?.bio || '' }) }
      catch (requestError) { if (active) setError(requestError.response?.data?.message || 'تعذر تحميل الملف الشخصي.') }
      finally { if (active) setLoading(false) }
    }
    load()
    return () => { active = false }
  }, [retry])
  function updateField(event) { setProfile((current) => ({ ...current, [event.target.name]: event.target.value })); setError(''); setSuccess('') }
  async function saveProfile(event) {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('')
    try { const response = await api.put('/profile', profile); if (response.data?.user) dispatch(setCredentials(response.data.user)); setSuccess(response.data?.message || 'تم حفظ الملف الشخصي.') }
    catch (requestError) { setError(requestError.response?.data?.message || 'تعذر حفظ التغييرات.') }
    finally { setSaving(false) }
  }
  async function savePassword(event) {
    event.preventDefault(); setError(''); setSuccess('')
    if (password.password.length < 8) { setError('كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.'); return }
    if (password.password !== password.password_confirmation) { setError('تأكيد كلمة المرور غير مطابق.'); return }
    setPasswordSaving(true)
    try { const response = await api.put('/profile/password', password); setPassword(blankPassword); setSuccess(response.data?.message || 'تم تحديث كلمة المرور.') }
    catch (requestError) { setError(requestError.response?.data?.message || 'تعذر تحديث كلمة المرور.') }
    finally { setPasswordSaving(false) }
  }
  return <AdminLayout><div className="mx-auto max-w-3xl"><header className="mb-6"><p className="text-sm font-bold text-wanas-coral">حساب المسؤول</p><h1 className="mt-1 text-2xl font-extrabold text-wanas-plum">الملف الشخصي</h1></header>
    {loading && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل الملف الشخصي…</p>}
    {!loading && error && !profile.name && <p className="rounded-xl bg-white p-5 text-red-700" role="alert">{error}<button className="ms-3 underline" onClick={() => setRetry((count) => count + 1)}>إعادة المحاولة</button></p>}
    {!loading && profile.name && <><section className="rounded-xl border border-wanas-line bg-white p-5"><h2 className="font-bold text-wanas-plum">بيانات الحساب</h2>{error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}{success && <p className="mt-3 text-sm text-green-800" role="status">{success}</p>}<form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>{[['name', 'الاسم'], ['email', 'البريد الإلكتروني'], ['phoneNumber', 'رقم الهاتف'], ['bio', 'نبذة']].map(([name, label]) => <label key={name} className={`text-sm font-semibold text-wanas-plum ${name === 'bio' ? 'sm:col-span-2' : ''}`}>{label}{name === 'bio' ? <textarea className="mt-1 w-full rounded border border-wanas-lavender p-3" name={name} maxLength={1000} rows={4} value={profile[name]} onChange={updateField} /> : <input className="mt-1 min-h-10 w-full rounded border border-wanas-lavender px-3" name={name} type={name === 'email' ? 'email' : name === 'phoneNumber' ? 'tel' : 'text'} required={name === 'name' || name === 'email'} maxLength={name === 'name' ? 100 : name === 'phoneNumber' ? 20 : 255} value={profile[name]} onChange={updateField} />}</label>)}<button disabled={saving} className="min-h-11 rounded bg-wanas-plum px-4 font-bold text-white disabled:opacity-60 sm:col-span-2">{saving ? 'جارٍ الحفظ…' : 'حفظ التغييرات'}</button></form></section>
      <section className="mt-5 rounded-xl border border-wanas-line bg-white p-5"><h2 className="font-bold text-wanas-plum">تغيير كلمة المرور</h2><form className="mt-4 grid gap-4" onSubmit={savePassword}>{[['current_password', 'كلمة المرور الحالية'], ['password', 'كلمة المرور الجديدة'], ['password_confirmation', 'تأكيد كلمة المرور الجديدة']].map(([name, label]) => <label key={name} className="text-sm font-semibold text-wanas-plum">{label}<input className="mt-1 min-h-10 w-full rounded border border-wanas-lavender px-3" type="password" name={name} required minLength={name === 'current_password' ? undefined : 8} autoComplete={name === 'current_password' ? 'current-password' : 'new-password'} value={password[name]} onChange={(event) => setPassword((current) => ({ ...current, [name]: event.target.value }))} /></label>)}<button disabled={passwordSaving} className="min-h-11 rounded border border-wanas-lavender px-4 font-bold text-wanas-plum disabled:opacity-60">{passwordSaving ? 'جارٍ التحديث…' : 'تحديث كلمة المرور'}</button></form></section></>}
  </div></AdminLayout>
}
export default AdminProfilePage
