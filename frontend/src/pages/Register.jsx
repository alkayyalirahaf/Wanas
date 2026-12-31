import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import Footer from '../components/layout/Footer.jsx'
import api, { getCsrfCookie } from '../services/axios.js'
import { setCredentials } from '../features/auth/authSlice.js'

const emptyAccount = {
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
}

const emptyProfile = {
  specialty: '',
  bio: '',
  price: '',
  city: '',
  address: '',
}

function getApiError(requestError, fallbackMessage) {
  const responseData = requestError.response?.data

  if (responseData?.errors) {
    const firstError = Object.values(responseData.errors)[0]
    if (firstError?.[0]) return firstError[0]
  }

  return responseData?.message || fallbackMessage
}

function Register() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const auth = useSelector((state) => state.auth)

  const [role, setRole] = useState('member')
  const [step, setStep] = useState('account')
  const [account, setAccount] = useState(emptyAccount)
  const [profile, setProfile] = useState(emptyProfile)
  const [idCard, setIdCard] = useState(null)
  const [license, setLicense] = useState(null)
  const [commissionAccepted, setCommissionAccepted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [googleMessage, setGoogleMessage] = useState('')

  const isPendingSpecialist =
    auth.isAuthenticated &&
    auth.user?.role === 'specialist' &&
    auth.user.status === 'Pending'
  const currentStep = isPendingSpecialist && step === 'account' ? 'profile' : step
  const currentRole = isPendingSpecialist ? 'specialist' : role

  const rolePages = {
    member: '/member/dashboard',
    specialist: '/specialist/dashboard',
    facilitator: '/facilitator/dashboard',
    admin: '/admin/dashboard',
  }

  if (auth.initialized && auth.isAuthenticated && !isPendingSpecialist) {
    return <Navigate to={rolePages[auth.user.role] || '/'} replace />
  }

  function changeAccountField(event) {
    setAccount({ ...account, [event.target.name]: event.target.value })
  }

  function changeProfileField(event) {
    setProfile({ ...profile, [event.target.name]: event.target.value })
  }

  async function createAccount(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (account.password !== account.password_confirmation) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }

    setLoading(true)

    try {
      await getCsrfCookie()
      const response = await api.post('/register', { ...account, role })
      dispatch(setCredentials(response.data.user))

      if (role === 'member') {
        navigate('/member/dashboard', { replace: true })
        return
      }

      setStep('profile')
      setMessage('تم إنشاء حسابك. أكمل ملفك المهني لرفع طلبك للمراجعة.')
    } catch (requestError) {
      setError(getApiError(requestError, 'تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.'))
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
      await getCsrfCookie()
      await api.put('/specialist/profile', {
        ...profile,
        price: Number(profile.price),
      })
      setStep('documents')
      setMessage('تم حفظ الملف المهني. ارفع وثيقتي التحقق للمتابعة.')
    } catch (requestError) {
      setError(getApiError(requestError, 'تعذر حفظ الملف المهني. يرجى المحاولة مرة أخرى.'))
    } finally {
      setLoading(false)
    }
  }

  function validateFile(file, fileLabel) {
    if (!file) return `يرجى اختيار ${fileLabel}.`

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf']
    if (!allowedTypes.includes(file.type)) {
      return `يجب أن تكون صيغة ${fileLabel} JPG أو JPEG أو PNG أو PDF.`
    }

    if (file.size > 5 * 1024 * 1024) {
      return `يجب ألا يتجاوز حجم ${fileLabel} خمسة ميغابايت.`
    }

    return ''
  }

  async function uploadDocuments(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (currentRole === 'specialist' && !commissionAccepted) {
      setError('يرجى الموافقة على سياسة عمولة منصة ونس قبل إرسال الطلب.')
      return
    }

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
      await getCsrfCookie()
      await api.post('/specialist/documents', formData)
      setStep('complete')
      setMessage('تم إرسال ملفك ووثائقك. سيبقى طلبك قيد المراجعة إلى أن تتم الموافقة عليه.')
    } catch (requestError) {
      setError(getApiError(requestError, 'تعذر رفع الوثائق. يرجى المحاولة مرة أخرى.'))
    } finally {
      setLoading(false)
    }
  }

  function showGoogleMessage() {
    setGoogleMessage('التسجيل باستخدام Google سيكون متاحاً قريباً.')
  }

  const inputClassName = 'min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-[11px] text-[13px] font-normal text-wanas-ink placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-[#f3ebef]'
  const labelClassName = 'flex flex-col gap-[7px] text-[12px] font-semibold text-wanas-plum'
  const buttonClassName = 'mt-1 flex min-h-[47px] cursor-pointer items-center justify-between rounded-lg bg-wanas-plum px-4 text-[13px] font-semibold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-wanas-cream text-wanas-ink">
      <div className="flex min-h-screen flex-col px-[7.2%] max-[800px]:px-[5%] max-[620px]:px-5">
        <header className="flex h-[84px] items-center justify-between border-b border-wanas-beige max-[620px]:h-[69px]">
          <Link
            className="inline-flex items-center gap-2.5 text-[23px] font-extrabold text-wanas-ink no-underline"
            to="/"
            aria-label="الصفحة الرئيسية لمنصة ونس"
          >
            <span className="grid size-[34px] place-items-center rounded-[11px] bg-[#f5ede4] font-[Georgia,serif] text-[22px] font-bold text-wanas-plum" aria-hidden="true">
              و
            </span>
            وَنَس
          </Link>
          <span className="text-[13px] text-[#8d828f] max-[620px]:text-[10px]">
            مساحة تشعر فيها بأنك مفهوم
          </span>
        </header>

        <main className="grid w-full max-w-[1120px] flex-1 grid-cols-2 items-center gap-[clamp(42px,8vw,105px)] self-center pt-[52px] pb-[60px] max-[800px]:grid-cols-[.85fr_1fr] max-[800px]:gap-9 max-[620px]:block max-[620px]:pt-[27px] max-[620px]:pb-[35px]">
          <section className="relative flex min-h-[440px] flex-col justify-between overflow-hidden rounded-[20px] bg-wanas-beige px-[45px] pt-12 pb-9 after:pointer-events-none after:absolute after:top-[154px] after:-left-20 after:size-[260px] after:rounded-full after:border after:border-wanas-lavender after:opacity-65 after:shadow-[0_0_0_24px_#e9dccb,0_0_0_25px_#b9a8c9,0_0_0_50px_#e9dccb,0_0_0_51px_#b9a8c9] max-[800px]:min-h-[390px] max-[800px]:px-7 max-[800px]:pt-[34px] max-[800px]:pb-[27px] max-[620px]:hidden">
            <div className="relative z-1">
              <span className="block text-[10px] font-bold text-wanas-plum">وَنَس · دعم وتواصل</span>
              <h1 className="mt-[26px] mb-[14px] text-[clamp(36px,4vw,48px)] leading-[1.35] font-semibold">
                مساحتك لتشعر<br />
                بالدعم <em className="text-wanas-coral not-italic">والطمأنينة.</em>
              </h1>
              <p className="max-w-[270px] text-[15px] leading-[1.7] text-wanas-muted">
                تبدأ المجتمعات الداعمة بخطوة أولى.
              </p>
            </div>
            <div className="relative z-1 flex items-center gap-[13px] text-[12px] leading-[1.6] text-wanas-muted">
              <span className="grid size-[35px] place-items-center rounded-xl bg-wanas-lavender text-[21px] text-wanas-plum" aria-hidden="true">✳</span>
              <span>خطوة صغيرة في كل مرة.<br /><strong className="text-wanas-plum">لك مكان بيننا.</strong></span>
            </div>
          </section>

          <section className="w-full max-w-[440px] justify-self-center py-3 max-[620px]:max-w-none max-[620px]:py-[18px]">
            <div className="mb-6">
              <span className="block text-[10px] font-bold text-wanas-plum">
                {currentStep === 'account' ? 'إنشاء حساب' : currentStep === 'profile' ? 'التحقق من المختص · الخطوة ١ من ٢' : currentStep === 'documents' ? 'التحقق من المختص · الخطوة ٢ من ٢' : 'حالة الطلب'}
              </span>
              <h2 className="mt-[9px] mb-[7px] text-[27px] font-bold">
                {currentStep === 'account' ? 'انضم إلى وَنَس' : currentStep === 'profile' ? 'أكمل ملفك المهني' : currentStep === 'documents' ? 'ارفع وثائقك' : 'تم إرسال الطلب'}
              </h2>
              <p className="text-[13px] leading-6 text-wanas-muted">
                {currentStep === 'account' ? 'اختر نوع الحساب الذي يناسبك.' : 'ستبقى حالة حسابك قيد الانتظار حتى تتم مراجعة طلبك.'}
              </p>
            </div>

            {message && <p className="mb-4 rounded-lg border border-wanas-lavender bg-[#f3edef] p-3 text-[12px] leading-6 text-wanas-plum" role="status">{message}</p>}
            {error && <p className="mb-4 rounded-lg border border-[#e9c1b4] bg-[#fff7f3] p-3 text-[12px] leading-6 text-[#974f48]" role="alert">{error}</p>}

            {currentStep === 'account' && (
              <>
                <div className="mb-[17px] grid grid-cols-2 gap-2.5 max-[380px]:grid-cols-1" role="group" aria-label="نوع الحساب">
                  <button className={`flex min-h-[67px] flex-col items-start justify-center gap-[5px] rounded-[9px] border px-3 py-2.5 text-start ${currentRole === 'member' ? 'border-wanas-coral bg-[#f4ece5] shadow-[inset_0_0_0_1px_#d9785d]' : 'border-wanas-lavender bg-white'}`} type="button" aria-pressed={currentRole === 'member'} onClick={() => setRole('member')}>
                    <span className="text-[12px] font-bold text-wanas-plum">عضو</span>
                    <small className="text-[10px] text-wanas-muted">اكتشف الدعم والمجتمع</small>
                  </button>
                  <button className={`flex min-h-[67px] flex-col items-start justify-center gap-[5px] rounded-[9px] border px-3 py-2.5 text-start ${currentRole === 'specialist' ? 'border-wanas-coral bg-[#f4ece5] shadow-[inset_0_0_0_1px_#d9785d]' : 'border-wanas-lavender bg-white'}`} type="button" aria-pressed={currentRole === 'specialist'} onClick={() => setRole('specialist')}>
                    <span className="text-[12px] font-bold text-wanas-plum">مختص</span>
                    <small className="text-[10px] text-wanas-muted">قدّم طلباً لتوفير الدعم المهني</small>
                  </button>
                </div>

                {currentRole === 'specialist' && (
                  <div className="mb-[15px] rounded-lg border border-wanas-beige bg-wanas-cream px-3.5 py-3 text-[11px] leading-6 text-wanas-muted">
                    <strong className="mb-1 block text-[12px] text-wanas-plum">يتطلب حساب المختص التحقق والموافقة</strong>
                    <p>ستبدأ حالة حسابك قيد الانتظار. أكمل ملفك وارفع بطاقة الهوية والترخيص المهني، ثم يراجع المسؤول طلبك قبل تقديم الخدمات.</p>
                  </div>
                )}

                <form className="flex flex-col gap-[15px]" onSubmit={createAccount}>
                  <label className={labelClassName}>
                    الاسم الكامل
                    <input className={inputClassName} name="name" autoComplete="name" maxLength="100" required value={account.name} onChange={changeAccountField} placeholder="أدخل اسمك" />
                  </label>
                  <label className={labelClassName}>
                    البريد الإلكتروني
                    <input className={inputClassName} dir="ltr" name="email" type="email" autoComplete="email" required value={account.email} onChange={changeAccountField} placeholder="you@example.com" />
                  </label>
                  <label className={labelClassName}>
                    كلمة المرور
                    <input className={inputClassName} dir="ltr" name="password" type="password" autoComplete="new-password" minLength="8" required value={account.password} onChange={changeAccountField} placeholder="٨ أحرف على الأقل" />
                  </label>
                  <label className={labelClassName}>
                    تأكيد كلمة المرور
                    <input className={inputClassName} dir="ltr" name="password_confirmation" type="password" autoComplete="new-password" minLength="8" required value={account.password_confirmation} onChange={changeAccountField} placeholder="أعد إدخال كلمة المرور" />
                  </label>
                  <button className={buttonClassName} type="submit" disabled={loading}>
                    {loading ? 'جارٍ إنشاء الحساب…' : currentRole === 'specialist' ? 'إنشاء حساب مختص' : 'إنشاء حساب عضو'}
                    <span className="text-[18px]" aria-hidden="true">←</span>
                  </button>
                </form>

                <p className="mt-[18px] text-center text-[12px] text-wanas-muted">
                  لديك حساب بالفعل؟ <Link className="font-semibold text-wanas-plum" to="/login">سجّل الدخول</Link>
                </p>
                <div className="mt-[18px] mb-[13px] flex items-center gap-3 text-[11px] text-[#938593] before:h-px before:flex-1 before:bg-wanas-beige after:h-px after:flex-1 after:bg-wanas-beige"><span>أو</span></div>
                <button className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-wanas-lavender bg-white text-[12px] font-semibold text-wanas-plum hover:bg-wanas-cream" type="button" onClick={showGoogleMessage}>
                  <svg className="size-[19px]" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
                    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z" />
                    <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18z" />
                    <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.2 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.2 11.4-8.2z" />
                  </svg>
                  المتابعة باستخدام Google
                </button>
                {googleMessage && <p className="mt-2 text-center text-[11px] text-wanas-muted" role="status">{googleMessage}</p>}
              </>
            )}

            {currentStep === 'profile' && (
              <>
                <div className="mb-[18px] rounded-lg border border-wanas-beige bg-wanas-cream px-3.5 py-3 text-[11px] leading-6 text-wanas-muted">
                  <strong className="mb-1 block text-[12px] text-wanas-plum">قبل تقديم الخدمات</strong>
                  <p>أكمل ملفك وارفع بطاقة الهوية والترخيص المهني. يجب أن يوافق المسؤول على ملفك ووثائقك قبل ظهورك للأعضاء أو استقبال الحجوزات.</p>
                </div>
                <form className="flex flex-col gap-[15px]" onSubmit={saveProfile}>
                  <label className={labelClassName}>
                    التخصص
                    <input className={inputClassName} name="specialty" required maxLength="100" value={profile.specialty} onChange={changeProfileField} placeholder="مثال: الإرشاد الأسري" />
                  </label>
                  <label className={labelClassName}>
                    نبذة مهنية
                    <textarea className={`${inputClassName} min-h-20 resize-y`} name="bio" required rows="3" value={profile.bio} onChange={changeProfileField} placeholder="اكتب نبذة عن خبرتك المهنية" />
                  </label>
                  <label className={labelClassName}>
                    سعر الجلسة (دينار أردني)
                    <input className={inputClassName} dir="ltr" name="price" type="number" min="0" step="0.01" required value={profile.price} onChange={changeProfileField} placeholder="65.00" />
                  </label>
                  {profile.price !== '' && Number(profile.price) >= 0 && (
                    <div className="-mt-1 rounded-lg border border-wanas-beige bg-wanas-cream px-3.5 py-3 text-[11px] leading-6 text-wanas-muted">
                      <strong className="mb-1 block text-[12px] text-wanas-plum">توزيع توضيحي وتقديري لقيمة الجلسة</strong>
                      <div className="flex justify-between gap-4 border-t border-wanas-beige py-1"><span>سعر الجلسة</span><b className="whitespace-nowrap text-wanas-plum" dir="ltr">{Number(profile.price).toFixed(2)} د.أ</b></div>
                      <div className="flex justify-between gap-4 border-t border-wanas-beige py-1"><span>عمولة وَنَس المقترحة (١٥٪)</span><b className="whitespace-nowrap text-wanas-plum" dir="ltr">{(Number(profile.price) * 0.15).toFixed(2)} د.أ</b></div>
                      <div className="flex justify-between gap-4 border-t border-wanas-beige py-1"><span>حصة المختص التقديرية (٨٥٪)</span><b className="whitespace-nowrap text-wanas-plum" dir="ltr">{(Number(profile.price) * 0.85).toFixed(2)} د.أ</b></div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 max-[380px]:grid-cols-1">
                    <label className={labelClassName}>
                      المدينة
                      <input className={inputClassName} name="city" required maxLength="100" value={profile.city} onChange={changeProfileField} placeholder="أدخل المدينة" />
                    </label>
                    <label className={labelClassName}>
                      العنوان
                      <input className={inputClassName} name="address" required maxLength="255" value={profile.address} onChange={changeProfileField} placeholder="عنوان مكان العمل" />
                    </label>
                  </div>
                  <button className={buttonClassName} type="submit" disabled={loading}>
                    {loading ? 'جارٍ حفظ الملف…' : 'حفظ الملف والمتابعة'}
                    <span className="text-[18px]" aria-hidden="true">←</span>
                  </button>
                </form>
              </>
            )}

            {currentStep === 'documents' && (
              <>
                <div className="mb-[18px] rounded-lg border border-wanas-beige bg-wanas-cream px-3.5 py-3 text-[11px] leading-6 text-wanas-muted">
                  <strong className="mb-1 block text-[12px] text-wanas-plum">الوثيقتان مطلوبتان</strong>
                  <p>الصيغ المقبولة: JPG أو JPEG أو PNG أو PDF. الحد الأقصى لحجم كل وثيقة خمسة ميغابايت.</p>
                </div>
                {currentRole === 'specialist' && (
                  <div className="mb-[18px] rounded-lg border border-wanas-lavender bg-white px-3.5 py-3 text-[12px] leading-6 text-wanas-ink">
                    <strong className="mb-1 block text-[13px] text-wanas-plum">سياسة عمولة منصة ونس</strong>
                    <p>تحصل منصة ونس على عمولة بنسبة 15% من قيمة كل حجز مدفوع، ويستحق الأخصائي 85% من قيمة الحجز.</p>
                    <label className="mt-3 flex cursor-pointer items-start gap-2 text-[12px] font-semibold text-wanas-plum">
                      <input
                        className="mt-1 size-4 shrink-0 accent-wanas-plum"
                        type="checkbox"
                        checked={commissionAccepted}
                        onChange={(event) => setCommissionAccepted(event.target.checked)}
                      />
                      <span>أقر بأنني قرأت سياسة عمولة منصة ونس وأوافق عليها.</span>
                    </label>
                    {!commissionAccepted && (
                      <p className="mt-2 text-[11px] text-wanas-muted" role="status">
                        يجب الموافقة على السياسة قبل إرسال الطلب.
                      </p>
                    )}
                  </div>
                )}
                <form className="flex flex-col gap-[15px]" onSubmit={uploadDocuments}>
                  <label className={labelClassName}>
                    بطاقة الهوية
                    <input className={`${inputClassName} bg-wanas-cream p-[9px]`} type="file" required accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={(event) => setIdCard(event.target.files[0] || null)} />
                    {idCard && <small className="break-all font-normal text-wanas-muted" dir="auto">الملف المحدد: {idCard.name}</small>}
                  </label>
                  <label className={labelClassName}>
                    الترخيص المهني
                    <input className={`${inputClassName} bg-wanas-cream p-[9px]`} type="file" required accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={(event) => setLicense(event.target.files[0] || null)} />
                    {license && <small className="break-all font-normal text-wanas-muted" dir="auto">الملف المحدد: {license.name}</small>}
                  </label>
                  <button className={buttonClassName} type="submit" disabled={loading}>
                    {loading ? 'جارٍ رفع الوثائق…' : 'رفع الوثائق'}
                    <span className="text-[18px]" aria-hidden="true">←</span>
                  </button>
                </form>
              </>
            )}

            {currentStep === 'complete' && (
              <div className="mt-5 rounded-lg border border-wanas-beige bg-wanas-cream p-4 text-[12px] leading-7 text-wanas-muted">
                <strong className="block text-[13px] text-wanas-plum">طلبك قيد المراجعة</strong>
                <p className="mt-1">ستبقى حالة حسابك قيد الانتظار حتى يراجع المسؤول ملفك والوثائق ويوافق عليها.</p>
                <button className="mt-4 flex min-h-[45px] w-full items-center justify-center rounded-lg border border-wanas-beige bg-[#f3edef] px-4 text-[13px] font-semibold text-wanas-plum hover:bg-wanas-beige" type="button" onClick={() => navigate('/specialist/dashboard')}>
                  متابعة
                </button>
              </div>
            )}

            <p className="mt-[25px] border-t border-wanas-beige pt-4 text-center text-[10px] text-wanas-muted">
              نتعامل مع معلوماتك بكل عناية.
            </p>
          </section>
        </main>
      </div>

      <Footer />
    </div>
  )
}

export default Register
