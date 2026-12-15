import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import FormMessage from '../components/FormMessage'
import { getApiError } from '../components/apiMessages'
import GoogleSignInButton from '../components/GoogleSignInButton'
import { useAuth } from '../context/authState'
import { rolePath } from '../components/rolePath'

export default function LoginPage({ admin = false }) {
  const { login, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const returnPath = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}${location.state.from.hash || ''}`
    : null
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  if (isAuthenticated) return <Navigate to={rolePath(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const account = await login(email, password, admin)
      navigate(!admin && returnPath ? returnPath : rolePath(account.role), { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout eyebrow={admin ? 'مساحة آمنة لإدارة منصة وَنَس.' : 'أهلاً بعودتك، يسعدنا وجودك معنا.'}>
      <div className="form-heading"><span className="eyebrow">{admin ? 'دخول المسؤولين' : 'مرحباً بعودتك'}</span><h2>{admin ? 'تسجيل دخول المسؤول' : 'تسجيل الدخول إلى وَنَس'}</h2><p>{admin ? 'أدخل بيانات حساب المسؤول للمتابعة.' : 'أدخل بياناتك للمتابعة.'}</p></div>
      <FormMessage>{error}</FormMessage>
      <form className="form-stack" onSubmit={handleSubmit}>
        <label>البريد الإلكتروني<input dir="ltr" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label>كلمة المرور<input dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="أدخل كلمة المرور" /></label>
        <button className="primary-button" disabled={loading}>{loading ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}<span aria-hidden="true">←</span></button>
      </form>
      {!admin && <p className="form-switch">جديد في وَنَس؟ <Link to="/register">أنشئ حساباً</Link></p>}
      {admin && <p className="form-switch"><Link to="/login">العودة إلى دخول الأعضاء</Link></p>}
      {!admin && <GoogleSignInButton />}
      <div className="privacy-note">نتعامل مع معلوماتك بكل عناية.</div>
    </AuthLayout>
  )
}
