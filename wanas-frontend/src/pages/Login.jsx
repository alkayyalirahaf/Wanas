
import Footer from '../components/layout/Footer.jsx'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useState } from 'react'
import { loginUser } from '../features/auth/authSlice'

function Login() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()

  const { loading, error } = useSelector((state) => state.auth)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    try {
      await dispatch(
        loginUser({ email, password })
      ).unwrap()

      const returnDestination = location.state?.from
      const previousPage = returnDestination?.pathname
        ? `${returnDestination.pathname}${returnDestination.search || ''}${returnDestination.hash || ''}`
        : '/'
      const previousState = returnDestination?.state

      navigate(previousPage, {
        replace: true,
        state: previousState,
      })
    } catch {
      // The error is stored in Redux and displayed in the form.
    }
  }

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-wanas-cream text-wanas-ink">
      <div className="flex min-h-screen flex-col px-[7.2%] max-[800px]:px-[5%] max-[620px]:px-5">
        <header className="flex h-[84px] items-center justify-between border-b border-wanas-beige max-[620px]:h-[69px]">
          <Link
            className="inline-flex items-center gap-2.5 text-[23px] font-extrabold text-wanas-ink no-underline"
            to="/"
            aria-label="الصفحة الرئيسية لمنصة ونس"
          >
            <span
              className="grid size-[34px] place-items-center rounded-[11px] bg-[#f5ede4] font-[Georgia,serif] text-[22px] font-bold text-wanas-plum"
              aria-hidden="true"
            >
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
              <span className="block text-[10px] font-bold text-wanas-plum">
                وَنَس · دعم وتواصل
              </span>

              <h1 className="mt-[26px] mb-[14px] text-[clamp(36px,4vw,48px)] leading-[1.35] font-semibold">
                مساحتك لتشعر<br />
                بالدعم <em className="text-wanas-coral not-italic">والطمأنينة.</em>
              </h1>

              <p className="max-w-[270px] text-[15px] leading-[1.7] text-wanas-muted">
                أهلاً بعودتك، يسعدنا وجودك معنا.
              </p>
            </div>

            <div className="relative z-1 flex items-center gap-[13px] text-[12px] leading-[1.6] text-wanas-muted">
              <span
                className="grid size-[35px] place-items-center rounded-xl bg-wanas-lavender text-[21px] text-wanas-plum"
                aria-hidden="true"
              >
                ✳
              </span>

              <span>
                خطوة صغيرة في كل مرة.<br />
                <strong className="text-wanas-plum">لك مكان بيننا.</strong>
              </span>
            </div>
          </section>

          <section className="w-full max-w-[440px] justify-self-center py-3 max-[620px]:max-w-none max-[620px]:py-[18px]">
            <div className="mb-6">
              <span className="block text-[10px] font-bold text-wanas-plum">
                مرحباً بعودتك
              </span>

              <h2 className="mt-[9px] mb-[7px] text-[27px] font-bold">
                تسجيل الدخول إلى وَنَس
              </h2>

              <p className="text-[13px] text-wanas-muted">
                أدخل بياناتك للمتابعة.
              </p>
            </div>

            <form className="flex flex-col gap-[15px]" onSubmit={handleSubmit}>
              <label className="flex flex-col gap-[7px] text-[12px] font-semibold text-wanas-plum">
                البريد الإلكتروني

                <input
                  className="min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-[11px] text-[13px] font-normal text-wanas-ink placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-[#f3ebef]"
                  type="email"
                  dir="ltr"
                  autoComplete="username"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>

              <label className="flex flex-col gap-[7px] text-[12px] font-semibold text-wanas-plum">
                كلمة المرور

                <input
                  className="min-h-11 w-full rounded-lg border border-wanas-lavender bg-white px-3 py-[11px] text-[13px] font-normal text-wanas-ink placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-[#f3ebef]"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  placeholder="أدخل كلمة المرور"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>

              {error && (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}

              <button
                className="mt-1 flex min-h-[47px] cursor-pointer items-center justify-between rounded-lg bg-wanas-plum px-4 text-[13px] font-semibold text-white hover:bg-wanas-plum-deep disabled:cursor-not-allowed disabled:opacity-60"
                type="submit"
                disabled={loading}
              >
                {loading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}

                <span className="text-[18px]" aria-hidden="true">
                  ←
                </span>
              </button>
            </form>

            <p className="mt-[18px] text-center text-[12px] text-wanas-muted">
              جديد في وَنَس؟{' '}
              <Link className="font-semibold text-wanas-plum" to="/register">
                أنشئ حساباً
              </Link>
            </p>

            <div className="mt-[18px] mb-[13px] flex items-center gap-3 text-[11px] text-[#938593] before:h-px before:flex-1 before:bg-wanas-beige after:h-px after:flex-1 after:bg-wanas-beige">
              <span>أو</span>
            </div>

            <button
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-wanas-lavender bg-white text-[12px] font-semibold text-wanas-plum"
              type="button"
              disabled
            >
              <svg className="size-[19px]" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z" />
                <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18z" />
                <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.2 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.2 11.4-8.2z" />
              </svg>

              المتابعة باستخدام Google
            </button>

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

export default Login
