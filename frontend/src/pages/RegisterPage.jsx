import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import AuthLayout from '../layouts/AuthLayout'
import FormMessage from '../components/FormMessage'
import { getApiError, translateApiMessage } from '../components/apiMessages'
import GoogleSignInButton from '../components/GoogleSignInButton'
import { useAuth } from '../context/authState'
import { API_URL } from '../context/apiConfig'
import { rolePath } from '../components/rolePath'

const initialFields = { name: '', email: '', password: '', password_confirmation: '' }

export default function RegisterPage() {
  const { completeRegistration, isAuthenticated, user, token } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('member')
  const [fields, setFields] = useState(initialFields)
  const [profile, setProfile] = useState({ specialty: '', bio: '', price: '', city: '', address: '' })
  const [idCard, setIdCard] = useState(null)
  const [license, setLicense] = useState(null)
  const [step, setStep] = useState(user?.role === 'specialist' && user.status === 'Pending' ? 'profile' : 'account')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  if (isAuthenticated && !(user.role === 'specialist' && user.status === 'Pending')) return <Navigate to={rolePath(user.role)} replace />

  function changeField(event) {
    setFields({ ...fields, [event.target.name]: event.target.value })
  }

  function changeProfile(event) {
    setProfile({ ...profile, [event.target.name]: event.target.value })
  }

  async function register(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (fields.password !== fields.password_confirmation) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }
    setLoading(true)
    try {
      const response = await axios.post(`${API_URL}/register`, { ...fields, role })
      completeRegistration(response.data.user, response.data.token)
      if (role === 'member') {
        navigate(rolePath(response.data.user.role), { replace: true })
      } else {
        setStep('profile')
        setMessage('تم إنشاء حسابك، وحالته قيد الانتظار إلى حين إكمال خطوات التحقق.')
      }
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      await axios.put(`${API_URL}/specialist/profile`, { ...profile, price: Number(profile.price) }, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setStep('documents')
      setMessage('تم حفظ الملف المهني. ارفع وثيقتي التحقق للمتابعة.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  function validateFile(file, label) {
    if (!file) return `يرجى اختيار ${label}.`
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) return `يجب أن تكون صيغة ${label} ‏JPG أو JPEG أو PNG أو PDF.`
    if (file.size > 5 * 1024 * 1024) return `يجب ألا يتجاوز حجم ${label} خمسة ميغابايت.`
    return ''
  }

  async function uploadDocuments(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const fileError = validateFile(idCard, 'بطاقة الهوية') || validateFile(license, 'الترخيص المهني')
    if (fileError) {
      setError(fileError)
      return
    }
    const formData = new FormData()
    formData.append('id_card', idCard)
    formData.append('license', license)
    setLoading(true)
    try {
      const response = await axios.post(`${API_URL}/specialist/documents`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setStep('complete')
      setMessage(translateApiMessage(response.data.message))
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  if (step === 'profile' || step === 'documents' || step === 'complete') {
    return (
      <AuthLayout eyebrow="أكمل طلبك للانضمام إلى المختصين في وَنَس، خطوةً بخطوة.">
        <div className="form-heading"><span className="eyebrow">التحقق من المختص · {step === 'profile' ? 'الخطوة ١ من ٢' : step === 'documents' ? 'الخطوة ٢ من ٢' : 'حالة الطلب'}</span><h2>{step === 'profile' ? 'أكمل ملفك المهني' : step === 'documents' ? 'ارفع وثائقك' : 'تم إرسال الطلب'}</h2><p>ستبقى حالة حسابك <strong>قيد الانتظار</strong> حتى يراجعه المسؤول.</p></div>
        <FormMessage type="success">{message}</FormMessage><FormMessage>{error}</FormMessage>
        {step === 'profile' && <>
          <div className="notice-card"><strong>قبل تقديم الخدمات</strong><p>أكمل ملفك وارفع بطاقة الهوية والترخيص المهني. يجب أن يوافق المسؤول على ملفك والوثيقتين. لن يظهر ملفك في بحث الأعضاء ولن تستقبل حجوزات قبل الموافقة.</p></div>
          <form className="form-stack" onSubmit={saveProfile}>
            <label>التخصص<input name="specialty" required maxLength="100" value={profile.specialty} onChange={changeProfile} placeholder="مثال: الإرشاد الأسري" /></label>
            <label>نبذة مهنية<textarea name="bio" required rows="3" value={profile.bio} onChange={changeProfile} placeholder="اكتب نبذة عن خبرتك المهنية" /></label>
            <label>سعر الجلسة (دينار أردني)<input dir="ltr" name="price" type="number" min="0" step="0.01" required value={profile.price} onChange={changeProfile} placeholder="65.00" /></label>
            {profile.price !== '' && Number(profile.price) >= 0 && <div className="commission-card"><strong>توزيع توضيحي وتقديري لقيمة الجلسة</strong><div><span>سعر الجلسة</span><b dir="ltr">{Number(profile.price).toFixed(2)} د.أ</b></div><div><span>عمولة وَنَس المقترحة (١٥٪)</span><b dir="ltr">{(Number(profile.price) * .15).toFixed(2)} د.أ</b></div><div><span>حصة المختص التقديرية (٨٥٪)</span><b dir="ltr">{(Number(profile.price) * .85).toFixed(2)} د.أ</b></div></div>}
            <div className="field-row"><label>المدينة<input name="city" required maxLength="100" value={profile.city} onChange={changeProfile} placeholder="أدخل المدينة" /></label><label>العنوان<input name="address" required maxLength="255" value={profile.address} onChange={changeProfile} placeholder="عنوان مكان العمل" /></label></div>
            <button className="primary-button" disabled={loading}>{loading ? 'جارٍ حفظ الملف…' : 'حفظ الملف والمتابعة'}<span aria-hidden="true">←</span></button>
          </form>
        </>}
        {step === 'documents' && <>
          <div className="notice-card"><strong>الوثيقتان مطلوبتان</strong><p>الصيغ المقبولة: JPG أو JPEG أو PNG أو PDF. الحد الأقصى لحجم كل وثيقة هو ٥ ميغابايت.</p></div>
          <form className="form-stack" onSubmit={uploadDocuments}>
            <label>بطاقة الهوية<input type="file" required accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={(event) => setIdCard(event.target.files[0] || null)} />{idCard && <small className="file-caption" dir="auto">الملف المحدد: {idCard.name}</small>}</label>
            <label>الترخيص المهني<input type="file" required accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={(event) => setLicense(event.target.files[0] || null)} />{license && <small className="file-caption" dir="auto">الملف المحدد: {license.name}</small>}</label>
            <button className="primary-button" disabled={loading}>{loading ? 'جارٍ رفع الوثائق…' : 'رفع الوثائق'}<span aria-hidden="true">←</span></button>
          </form>
        </>}
        {step === 'complete' && <div className="notice-card success-card"><strong>طلبك قيد المراجعة</strong><p>تم إرسال ملفك ووثائقك. ستبقى حالة حسابك قيد الانتظار حتى يراجعها المسؤول ويوافق عليها. يمكنك تسجيل الخروج الآن؛ ويسمح النظام بتسجيل دخول المختصين الذين ما زالت حالتهم قيد الانتظار.</p><button className="secondary-button" onClick={() => navigate('/account/specialist')}>متابعة</button></div>}
      </AuthLayout>
    )
  }

  return (
    <AuthLayout eyebrow="تبدأ المجتمعات الداعمة بخطوة أولى.">
      <div className="form-heading"><span className="eyebrow">إنشاء حساب</span><h2>انضم إلى وَنَس</h2><p>اختر نوع الحساب الذي يناسبك.</p></div>
      <div className="role-choice" role="group" aria-label="نوع الحساب"><button type="button" className={role === 'member' ? 'selected' : ''} onClick={() => setRole('member')}><span>عضو</span><small>اكتشف الدعم والمجتمع</small></button><button type="button" className={role === 'specialist' ? 'selected' : ''} onClick={() => setRole('specialist')}><span>مختص</span><small>قدّم طلباً لتوفير الدعم المهني</small></button></div>
      {role === 'specialist' && <div className="notice-card compact"><strong>يتطلب الحساب التحقق والموافقة</strong><p>ستبدأ حالة حسابك «قيد الانتظار». أكمل ملفك وارفع بطاقة الهوية والترخيص المهني. يجب أن يوافق المسؤول على ملفك ووثائقك قبل تقديم الخدمات. قبل إكمال الإعداد، ستظهر لك العمولة المقترحة لوَنس (١٥٪) وحصتك التقديرية (٨٥٪)، مع تحمّل وَنَس رسوم Stripe المقترحة.</p></div>}
      <FormMessage>{error}</FormMessage>
      <form className="form-stack" onSubmit={register}>
        <label>الاسم الكامل<input name="name" autoComplete="name" maxLength="100" required value={fields.name} onChange={changeField} placeholder="أدخل اسمك" /></label>
        <label>البريد الإلكتروني<input dir="ltr" name="email" type="email" autoComplete="email" required value={fields.email} onChange={changeField} placeholder="you@example.com" /></label>
        <label>كلمة المرور<input dir="ltr" name="password" type="password" autoComplete="new-password" minLength="8" required value={fields.password} onChange={changeField} placeholder="٨ أحرف على الأقل" /></label>
        <label>تأكيد كلمة المرور<input dir="ltr" name="password_confirmation" type="password" autoComplete="new-password" minLength="8" required value={fields.password_confirmation} onChange={changeField} placeholder="أعد إدخال كلمة المرور" /></label>
        <button className="primary-button" disabled={loading}>{loading ? 'جارٍ إنشاء الحساب…' : role === 'specialist' ? 'إنشاء حساب مختص' : 'إنشاء حساب عضو'}<span aria-hidden="true">←</span></button>
      </form>
      <p className="form-switch">لديك حساب بالفعل؟ <Link to="/login">سجّل الدخول</Link></p>
      <GoogleSignInButton />
    </AuthLayout>
  )
}
