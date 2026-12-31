import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { loginAdmin } from '../../features/auth/authSlice.js'

function AdminLoginPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { loading, error, isAuthenticated, user } = useSelector((state) => state.auth)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [validationError, setValidationError] = useState('')

  if (isAuthenticated && user?.role === 'admin') return <Navigate to="/admin/dashboard" replace />

  async function submit(event) {
    event.preventDefault()
    setValidationError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setValidationError('أدخل بريداً إلكترونياً صحيحاً.')
      return
    }
    if (!password) {
      setValidationError('كلمة المرور مطلوبة.')
      return
    }
    try {
      await dispatch(loginAdmin({ email, password })).unwrap()
      navigate('/admin/dashboard', { replace: true })
    } catch {
      // The Redux error is shown below.
    }
  }

  return (
    <main dir="rtl" lang="ar" className="grid min-h-screen place-items-center bg-wanas-cream px-4 py-10 text-wanas-ink">
      <section className="w-full max-w-md rounded-2xl border border-wanas-line bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-sm font-bold text-wanas-plum">وَنَس</Link>
        <p className="mt-8 text-sm font-bold text-wanas-coral">مساحة الإدارة</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum">تسجيل دخول المسؤول</h1>
        <p className="mt-2 text-sm text-wanas-muted">أدخل بيانات حساب المسؤول للمتابعة.</p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-semibold text-wanas-plum">البريد الإلكتروني
            <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender px-3 text-wanas-ink" dir="ltr" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-wanas-plum">كلمة المرور
            <input className="mt-2 min-h-11 w-full rounded-lg border border-wanas-lavender px-3 text-wanas-ink" dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {(validationError || error) && <p className="text-sm text-red-700" role="alert">{validationError || error}</p>}
          <button disabled={loading} className="min-h-11 w-full rounded-lg bg-wanas-plum px-4 font-bold text-white disabled:opacity-60" type="submit">{loading ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</button>
        </form>
      </section>
    </main>
  )
}

export default AdminLoginPage
