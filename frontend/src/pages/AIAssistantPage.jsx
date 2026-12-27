import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import api from '../services/axios.js'

const suggestions = [
  'كيف أجد مجموعة دعم تناسبني؟',
  'ما الخيارات المتاحة للحصول على دعم نفسي؟',
  'أحتاج إلى مساحة آمنة لأتحدث عما أشعر به.',
]

function getSessionTitle(session) {
  return session.title || session.preview || 'محادثة سابقة'
}

function AIAssistantPage() {
  const location = useLocation()
  const { initialized, isAuthenticated, user } = useSelector((state) => state.auth)
  const [sessions, setSessions] = useState([])
  const [sessionsPage, setSessionsPage] = useState(1)
  const [sessionsLastPage, setSessionsLastPage] = useState(1)
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionsError, setSessionsError] = useState('')
  const [sessionsRetry, setSessionsRetry] = useState(0)
  const [selectedSessionId, setSelectedSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversationLoading, setConversationLoading] = useState(false)
  const [error, setError] = useState('')
  const sendingRef = useRef(false)
  const selectingRef = useRef(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (!initialized || !isAuthenticated || user?.role !== 'member') return

    let isCurrent = true

    async function loadSessions() {
      try {
        const response = await api.get('/ai-assistant/sessions', {
          params: { page: sessionsPage },
        })
        if (!isCurrent) return

        const pageData = response.data || {}
        const loadedSessions = Array.isArray(pageData.data) ? pageData.data : []

        if (sessionsPage === 1) {
          setSessions(loadedSessions)
        } else {
          setSessions((currentSessions) => {
            const existingIds = new Set(currentSessions.map((session) => session.id))
            return [
              ...currentSessions,
              ...loadedSessions.filter((session) => !existingIds.has(session.id)),
            ]
          })
        }

        setSessionsLastPage(pageData.last_page || 1)
        setSessionsError('')
      } catch (requestError) {
        if (isCurrent) {
          setSessionsError(requestError.response?.data?.message || 'تعذر تحميل محادثاتك حالياً.')
        }
      } finally {
        if (isCurrent) setSessionsLoading(false)
      }
    }

    loadSessions()

    return () => {
      isCurrent = false
    }
  }, [initialized, isAuthenticated, user?.role, sessionsPage, sessionsRetry])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading, conversationLoading])

  async function openConversation(sessionId) {
    if (sendingRef.current || selectingRef.current) return

    selectingRef.current = true
    setSelectedSessionId(sessionId)
    setMessages([])
    setError('')
    setConversationLoading(true)

    try {
      const response = await api.get('/ai-assistant/sessions/' + sessionId)
      setMessages(Array.isArray(response.data?.messages) ? response.data.messages : [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'تعذر فتح هذه المحادثة حالياً.')
    } finally {
      selectingRef.current = false
      setConversationLoading(false)
    }
  }

  function startNewConversation() {
    if (sendingRef.current || selectingRef.current) return

    setSelectedSessionId(null)
    setMessages([])
    setMessage('')
    setError('')
  }

  async function sendMessage(event, suggestedMessage) {
    event?.preventDefault()
    const text = (suggestedMessage || message).trim()

    if (!text || sendingRef.current || selectingRef.current) return

    sendingRef.current = true
    setLoading(true)
    setError('')
    setMessage('')
    setMessages((currentMessages) => [...currentMessages, { role: 'user', content: text }])

    try {
      const requestData = { message: text }
      if (selectedSessionId) requestData.sessionId = selectedSessionId

      const response = await api.post('/ai-assistant/chat', requestData)
      const data = response.data || {}
      const nextSessionId = data.sessionId || selectedSessionId

      if (nextSessionId) {
        setSelectedSessionId(nextSessionId)
        setSessions((currentSessions) => {
          const existingSession = currentSessions.find((session) => session.id === nextSessionId)
          const updatedSession = {
            id: nextSessionId,
            title: existingSession?.title || text.slice(0, 60),
            preview: text,
            updated_at: new Date().toISOString(),
          }

          return [updatedSession, ...currentSessions.filter((session) => session.id !== nextSessionId)]
        })
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        { role: 'assistant', content: data.reply || 'لم يصل رد من المساعد.' },
      ])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'تعذر إتمام الطلب. حاول مرة أخرى.')
      setMessage(text)
    } finally {
      sendingRef.current = false
      setLoading(false)
    }
  }

  function loadOlderSessions() {
    if (sessionsLoading) return
    setSessionsError('')
    setSessionsLoading(true)
    setSessionsPage((currentPage) => currentPage + 1)
  }

  function retrySessions() {
    if (sessionsLoading) return
    setSessionsError('')
    setSessionsLoading(true)
    setSessionsRetry((currentRetry) => currentRetry + 1)
  }

  if (!initialized) {
    return (
      <PublicLayout>
        <p className="min-h-[60vh] bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ التحقق من تسجيل الدخول…</p>
      </PublicLayout>
    )
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    )
  }

  if (user?.role !== 'member') {
    return <Navigate to="/" replace />
  }

  return (
    <PublicLayout>
      <main className="mx-auto w-full max-w-6xl flex-1 bg-wanas-cream px-4 py-8 text-wanas-plum sm:px-6 sm:py-12" dir="rtl" lang="ar">
        <header className="rounded-3xl bg-wanas-plum p-6 text-white sm:p-8">
          <p className="text-sm font-bold text-wanas-beige">مساحة آمنة للاستكشاف</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">مساعد وَنَس الذكي</h1>
          <p className="mt-3 max-w-2xl leading-8 text-white/85">تحدث عن احتياجك، وسأساعدك في استكشاف خيارات الدعم المتاحة على وَنَس. المساعد لا يغني عن المختصين.</p>
        </header>

        <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="rounded-3xl border border-wanas-line bg-white p-4 shadow-sm sm:p-5" aria-label="المحادثات السابقة">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">محادثاتي</h2>
              <button className="rounded-xl bg-wanas-lavender px-3 py-2 text-sm font-bold text-white hover:bg-wanas-plum disabled:opacity-50" type="button" disabled={loading || conversationLoading} onClick={startNewConversation}>محادثة جديدة</button>
            </div>
            {sessionsLoading && <p className="mt-4 text-sm text-wanas-muted" role="status">جارٍ تحميل محادثاتك…</p>}
            {!sessionsLoading && !sessionsError && sessions.length === 0 && <p className="mt-4 text-sm leading-6 text-wanas-muted">لا توجد محادثات سابقة. ابدأ محادثة جديدة متى شئت.</p>}
            {sessions.length > 0 && (
              <ul className="mt-4 max-h-[420px] space-y-2 overflow-y-auto">
                {sessions.map((session) => (
                  <li key={session.id}>
                    <button className={`w-full rounded-xl border p-3 text-right transition hover:border-wanas-lavender disabled:opacity-60 ${selectedSessionId === session.id ? 'border-wanas-lavender bg-[#F5EFF5]' : 'border-wanas-line bg-[#FFFEFC]'}`} type="button" disabled={loading || conversationLoading} onClick={() => openConversation(session.id)}>
                      <span className="block truncate font-semibold">{getSessionTitle(session)}</span>
                      {session.updated_at && <time className="mt-1 block text-xs text-wanas-muted">{new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium' }).format(new Date(session.updated_at))}</time>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {sessionsError && (
              <div className="mt-3 rounded-xl bg-[#FFF4F1] p-3 text-sm leading-6 text-[#8F433C]" role="alert">
                <p>{sessionsError}</p>
                <button className="mt-2 font-bold underline" type="button" onClick={retrySessions}>إعادة المحاولة</button>
              </div>
            )}
            {!sessionsLoading && !sessionsError && sessionsPage < sessionsLastPage && (
              <button className="mt-3 w-full rounded-xl border border-wanas-beige px-3 py-2 text-sm font-semibold text-wanas-plum hover:bg-wanas-cream" type="button" onClick={loadOlderSessions}>تحميل محادثات أقدم</button>
            )}
          </aside>

          <section className="flex min-h-[520px] flex-col rounded-3xl border border-wanas-line bg-white p-4 shadow-sm sm:p-6" aria-label="المحادثة">
            <div className="flex-1 space-y-4" aria-live="polite">
              {conversationLoading && <p className="rounded-xl bg-wanas-cream p-4 text-wanas-muted" role="status">جارٍ فتح المحادثة…</p>}
              {!conversationLoading && messages.length === 0 && (
                <div className="py-5">
                  <h2 className="text-xl font-bold">أهلاً بك، من أين تحب أن نبدأ؟</h2>
                  <p className="mt-2 leading-7 text-wanas-muted">اختر أحد الاقتراحات أو اكتب ما يدور في بالك.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {suggestions.map((suggestion) => (
                      <button className="rounded-full border border-[#DCCBDD] bg-[#FAF6FA] px-4 py-2 text-sm font-semibold text-wanas-plum hover:bg-[#F1E8F1] disabled:opacity-60" key={suggestion} type="button" disabled={loading || conversationLoading} onClick={() => sendMessage(null, suggestion)}>{suggestion}</button>
                    ))}
                  </div>
                </div>
              )}
              {!conversationLoading && messages.map((item, index) => (
                <div className={`flex ${item.role === 'user' ? 'justify-start' : 'justify-end'}`} key={item.id || `${item.role}-${index}`}>
                  <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 leading-7 ${item.role === 'user' ? 'bg-wanas-lavender text-white' : 'border border-wanas-line bg-wanas-cream text-wanas-plum'}`}>
                    <span className="mb-1 block text-xs font-bold opacity-75">{item.role === 'user' ? 'أنت' : 'مساعد وَنَس'}</span>
                    {item.content}
                  </p>
                </div>
              ))}
              {loading && <p className="w-fit rounded-2xl bg-wanas-cream px-4 py-3 text-wanas-muted" role="status">يفكر المساعد في رد مناسب…</p>}
              <div ref={messagesEndRef} />
            </div>
            {error && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">تعذر إتمام الطلب: {error}</p>}
            <form className="mt-5 flex flex-col gap-3 border-t border-wanas-line pt-4 sm:flex-row" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="assistant-message">اكتب رسالتك</label>
              <textarea id="assistant-message" rows="2" maxLength="5000" value={message} onChange={(changeEvent) => setMessage(changeEvent.target.value)} placeholder="اكتب رسالتك هنا…" className="min-h-14 flex-1 resize-y rounded-xl border border-wanas-beige px-4 py-3 leading-6 outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-wanas-lavender/20 disabled:bg-gray-100" disabled={loading || conversationLoading} />
              <button className="rounded-xl bg-wanas-lavender px-6 py-3 font-bold text-white hover:bg-wanas-plum disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={loading || conversationLoading || !message.trim()}>{loading ? 'جارٍ الإرسال…' : 'إرسال'}</button>
            </form>
            <p className="mt-3 text-xs leading-6 text-wanas-muted">تُحفظ المحادثات في حسابك. لا تشارك معلومات طبية أو شخصية شديدة الحساسية.</p>
          </section>
        </div>
      </main>
    </PublicLayout>
  )
}

export default AIAssistantPage
