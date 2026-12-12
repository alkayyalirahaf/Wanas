import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import { useAuth } from '../context/authState'

const roleNames = { member: 'عضو', specialist: 'مختص', facilitator: 'ميسّر', admin: 'مسؤول' }

export default function AccountPage() {
  const { role: routeRole } = useParams()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  async function handleLogout() {
    setLoading(true)
    try {
      await logout()
    } catch {
      // The local token is cleared even if the API cannot be reached.
    } finally {
      navigate('/login', { replace: true })
      setLoading(false)
    }
  }
  const pendingSpecialist = user.role === 'specialist' && user.status === 'Pending'
  return <AuthLayout eyebrow="تم تسجيل دخولك إلى حسابك في وَنَس."><div className="form-heading"><span className="eyebrow">{roleNames[routeRole] || 'حسابك'}</span><h2>أهلاً بك، {user.name}</h2><p>تم تسجيل دخولك بنجاح. يمكنك تسجيل الخروج من هذه الصفحة.</p></div>
    {pendingSpecialist && <div className="notice-card"><strong>التحقق من حساب المختص قيد الانتظار</strong><p>ستبقى حالة حسابك قيد الانتظار حتى يراجع المسؤول ملفك والوثائق المطلوبة ويوافق عليها. لن يظهر حسابك في بحث الأعضاء ولن تستقبل حجوزات قبل الموافقة.</p><Link className="inline-link" to="/register">متابعة إعداد الملف والوثائق ←</Link></div>}
    <div className="account-details"><div><span>البريد الإلكتروني</span><strong dir="ltr">{user.email}</strong></div><div><span>نوع الحساب</span><strong>{roleNames[user.role] || 'مستخدم'}</strong></div><div><span>الحالة</span><strong>{({ Pending: 'قيد الانتظار', Active: 'نشط', Blocked: 'محظور', Rejected: 'مرفوض' })[user.status] || 'غير محددة'}</strong></div></div>
    <button className="secondary-button full-button" onClick={handleLogout} disabled={loading}>{loading ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}</button>
  </AuthLayout>
}
