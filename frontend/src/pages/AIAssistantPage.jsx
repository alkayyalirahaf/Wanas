import { useEffect, useRef, useState } from 'react'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from '../components/apiMessages'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/authState'

const suggestions = [
  'كيف أجد مجموعة دعم تناسبني؟',
  'ما الخيارات المتاحة للحصول على دعم نفسي؟',
  'أحتاج إلى مساحة آمنة لأتحدث عما أشعر به.',
]
const pendingRequests = new Map()

function getSharedRequest(key, request) {
  if (!pendingRequests.has(key)) {
    const requestPromise = Promise.resolve()
      .then(request)
      .finally(() => {
        if (pendingRequests.get(key) === requestPromise) pendingRequests.delete(key)
      })
    pendingRequests.set(key, requestPromise)
  }

  return pendingRequests.get(key)
}

function getSessionTitle(session) {
  return session.title || session.preview || 'محادثة سابقة'
}

export default function AIAssistantPage() {
  const { token } = useAuth()
  const [sessionsResult, setSessionsResult] = useState({ key: '', items: [], currentPage: 1, lastPage: 1, error: '' })
  const [sessionsPage, setSessionsPage] = useState(1)
  const [sessionsRetry, setSessionsRetry] = useState(0)
  const [selectedSessionId, setSelectedSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversationLoading, setConversationLoading] = useState(false)
  const [error, setError] = useState('')
  const requestLock = useRef(false)
  const selectionLock = useRef(false)
  const messagesEndRef = useRef(null)
  const mountedRef = useRef(false)
  const sessionsRequestKey = `ai-sessions:${token || 'missing-token'}:${sessionsRetry}:${sessionsPage}`
  const sessionsLoading = sessionsResult.key !== sessionsRequestKey
  const sessions = sessionsResult.items
  const sessionsError = sessionsLoading ? '' : sessionsResult.error

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    let isCurrent = true
    const requestKey = sessionsRequestKey

    getSharedRequest(requestKey, () => axiosInstance.get('/ai-assistant/sessions', { params: { page: sessionsPage } }))
      .then((response) => {
        if (!isCurrent) return
        const pagination = response.data || {}
        const loadedItems = Array.isArray(pagination.data) ? pagination.data : []
        setSessionsResult((current) => {
          const existing = sessionsPage > 1 ? current.items : []
          const existingIds = new Set(existing.map((session) => session.id))
          return {
            key: requestKey,
            items: [...existing, ...loadedItems.filter((session) => !existingIds.has(session.id))],
            currentPage: pagination.current_page || sessionsPage,
            lastPage: pagination.last_page || 1,
            error: '',
          }
        })
      })
      .catch((requestError) => {
        if (!isCurrent) return
        setSessionsResult((current) => ({ ...current, key: requestKey, error: getApiError(requestError) }))
      })

    return () => { isCurrent = false }
  }, [sessionsRequestKey, sessionsPage, token])

  async function openConversation(sessionId) {
    if (selectionLock.current || requestLock.current) return
    selectionLock.current = true
    setSelectedSessionId(sessionId)
    setMessages([])
    setError('')
    setConversationLoading(true)

    try {
      const response = await getSharedRequest(
        `ai-conversation:${token}:${sessionId}`,
        () => axiosInstance.get(`/ai-assistant/sessions/${sessionId}`),
      )
      if (!mountedRef.current) return
      setMessages(Array.isArray(response.data?.messages) ? response.data.messages : [])
    } catch (requestError) {
      if (mountedRef.current) setError(getApiError(requestError))
    } finally {
      selectionLock.current = false
      if (mountedRef.current) setConversationLoading(false)
    }
  }

  function startNewConversation() {
    if (requestLock.current || selectionLock.current) return
    setSelectedSessionId(null)
    setMessages([])
    setMessage('')
    setError('')
  }

  async function sendMessage(event, suggestedMessage) {
    event?.preventDefault()
    const text = (suggestedMessage || message).trim()
    if (!text || requestLock.current || selectionLock.current) return

    requestLock.current = true
    setLoading(true)
    setError('')
    setMessage('')
    setMessages((current) => [...current, { role: 'user', content: text }])

    try {
      const response = await axiosInstance.post('/ai-assistant/chat', {
        message: text,
        ...(selectedSessionId ? { sessionId: selectedSessionId } : {}),
      })
      const data = response.data || {}
      const nextSessionId = data.sessionId || selectedSessionId
      if (nextSessionId) {
        setSelectedSessionId(nextSessionId)
        setSessionsResult((currentResult) => {
          const current = currentResult.key === sessionsRequestKey ? currentResult.items : []
          const previous = current.find((session) => session.id === nextSessionId)
          const nextSession = {
            id: nextSessionId,
            title: previous?.title || text.slice(0, 60),
            preview: text,
            updated_at: new Date().toISOString(),
          }
          return {
            key: sessionsRequestKey,
            items: [nextSession, ...current.filter((session) => session.id !== nextSessionId)],
            error: '',
          }
        })
      }
      setMessages((current) => [...current, { role: 'assistant', content: data.reply || 'لم يصل رد من المساعد.' }])
      window.setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 0)
    } catch (requestError) {
      setError(getApiError(requestError))
      setMessage(text)
    } finally {
      requestLock.current = false
      setLoading(false)
    }
  }

  return (
    <div dir="rtl" lang="ar" className="flex min-h-screen flex-col bg-[#FAF6F0] text-[#49324F]">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <header className="rounded-3xl bg-[#49324F] p-6 text-white sm:p-8">
          <p className="text-sm font-bold text-[#F0C6AF]">مساحة آمنة للاستكشاف</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">مساعد وَنَس الذكي</h1>
          <p className="mt-3 max-w-2xl leading-8 text-white/85">تحدث عن احتياجك، وسأساعدك في استكشاف خيارات الدعم المتاحة على وَنَس. المساعد لا يغني عن المختصين.</p>
        </header>

        <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="rounded-3xl border border-[#E9DCCB] bg-white p-4 shadow-sm sm:p-5" aria-label="المحادثات السابقة">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">محادثاتي</h2>
              <button type="button" disabled={loading || conversationLoading} onClick={startNewConversation} className="rounded-xl bg-[#805F7D] px-3 py-2 text-sm font-bold text-white hover:bg-[#49324F] disabled:opacity-50">محادثة جديدة</button>
            </div>
            {sessionsLoading && <p className="mt-4 text-sm text-[#645D65]" role="status">جارٍ تحميل محادثاتك…</p>}
            {!sessionsLoading && !sessionsError && sessions.length === 0 && <p className="mt-4 text-sm leading-6 text-[#645D65]">لا توجد محادثات سابقة. ابدأ محادثة جديدة متى شئت.</p>}
            {sessions.length > 0 && (
              <ul className="mt-4 max-h-[420px] space-y-2 overflow-y-auto">
                {sessions.map((session) => (
                  <li key={session.id}>
                    <button type="button" disabled={loading || conversationLoading} onClick={() => openConversation(session.id)} className={`w-full rounded-xl border p-3 text-right transition hover:border-[#805F7D] disabled:opacity-60 ${selectedSessionId === session.id ? 'border-[#805F7D] bg-[#F5EFF5]' : 'border-[#F0E9E0] bg-[#FFFEFC]'}`}>
                      <span className="block truncate font-semibold">{getSessionTitle(session)}</span>
                      {session.updated_at && <time className="mt-1 block text-xs text-[#766D75]">{new Intl.DateTimeFormat('ar-JO', { dateStyle: 'medium' }).format(new Date(session.updated_at))}</time>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {sessionsError && (
              <div className="mt-3 rounded-xl bg-[#FFF4F1] p-3 text-sm leading-6 text-[#8F433C]" role="alert">
                <p>{sessionsError}</p>
                <button className="mt-2 font-bold underline" type="button" onClick={() => setSessionsRetry((current) => current + 1)}>إعادة المحاولة</button>
              </div>
            )}
            {!sessionsLoading && !sessionsError && sessionsResult.currentPage < sessionsResult.lastPage && (
              <button className="mt-3 w-full rounded-xl border border-[#D8C9B8] px-3 py-2 text-sm font-semibold text-[#684D68] hover:bg-[#FAF6F0] disabled:opacity-50" type="button" disabled={sessionsLoading} onClick={() => setSessionsPage((current) => current + 1)}>تحميل محادثات أقدم</button>
            )}
          </aside>

          <section className="flex min-h-[520px] flex-col rounded-3xl border border-[#E9DCCB] bg-white p-4 shadow-sm sm:p-6" aria-label="المحادثة">
            <div className="flex-1 space-y-4" aria-live="polite">
              {conversationLoading && <p className="rounded-xl bg-[#FAF6F0] p-4 text-[#645D65]" role="status">جارٍ فتح المحادثة…</p>}
              {!conversationLoading && messages.length === 0 && (
                <div className="py-5">
                  <h2 className="text-xl font-bold">أهلاً بك، من أين تحب أن نبدأ؟</h2>
                  <p className="mt-2 leading-7 text-[#645D65]">اختر أحد الاقتراحات أو اكتب ما يدور في بالك.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {suggestions.map((suggestion) => (
                      <button key={suggestion} type="button" disabled={loading || conversationLoading} onClick={() => sendMessage(null, suggestion)} className="rounded-full border border-[#DCCBDD] bg-[#FAF6FA] px-4 py-2 text-sm font-semibold text-[#684D68] hover:bg-[#F1E8F1] disabled:opacity-60">{suggestion}</button>
                    ))}
                  </div>
                </div>
              )}
              {!conversationLoading && messages.map((item) => (
                <div key={item.id || `${item.role}-${item.created_at}-${item.content}`} className={`flex ${item.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                  <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 leading-7 ${item.role === 'user' ? 'bg-[#805F7D] text-white' : 'border border-[#E9DCCB] bg-[#FAF6F0] text-[#49324F]'}`}>
                    <span className="mb-1 block text-xs font-bold opacity-75">{item.role === 'user' ? 'أنت' : 'مساعد وَنَس'}</span>
                    {item.content}
                  </p>
                </div>
              ))}
              {loading && <p className="w-fit rounded-2xl bg-[#FAF6F0] px-4 py-3 text-[#645D65]" role="status">يفكر المساعد في رد مناسب…</p>}
              <div ref={messagesEndRef} />
            </div>
            {error && <p className="mt-4 rounded-xl bg-[#FFF4F1] p-3 leading-6 text-[#8F433C]" role="alert">تعذر إتمام الطلب: {error}</p>}
            <form className="mt-5 flex flex-col gap-3 border-t border-[#F0E9E0] pt-4 sm:flex-row" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="assistant-message">اكتب رسالتك</label>
              <textarea id="assistant-message" rows="2" maxLength="5000" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="اكتب رسالتك هنا…" className="min-h-14 flex-1 resize-y rounded-xl border border-[#D8C9B8] px-4 py-3 leading-6 outline-none focus:border-[#805F7D] focus:ring-2 focus:ring-[#805F7D]/20 disabled:bg-gray-100" disabled={loading || conversationLoading} />
              <button type="submit" disabled={loading || conversationLoading || !message.trim()} className="rounded-xl bg-[#805F7D] px-6 py-3 font-bold text-white hover:bg-[#49324F] disabled:cursor-not-allowed disabled:opacity-50">{loading ? 'جارٍ الإرسال…' : 'إرسال'}</button>
            </form>
            <p className="mt-3 text-xs leading-6 text-[#766D75]">تُحفظ المحادثات في حسابك. لا تشارك معلومات طبية أو شخصية شديدة الحساسية.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
