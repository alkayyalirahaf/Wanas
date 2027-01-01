import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  CallingState, ParticipantView, StreamCall, StreamTheme, StreamVideo,
  StreamVideoClient, useCall, useCallStateHooks,
} from '@stream-io/video-react-sdk'
import '@stream-io/video-react-sdk/dist/css/styles.css'
import api from '../services/axios.js'

const buttonClass = 'min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-bold text-wanas-plum hover:border-wanas-coral disabled:opacity-50'

function meetingError(error) {
  const status = error?.response?.status
  if ([401, 403, 404].includes(status)) return 'لا يمكنك الوصول إلى هذه الاستشارة.'
  if (status === 422) return 'الاستشارة غير متاحة الآن أو انتهى وقت الانضمام.'
  return 'تعذر الاتصال بالاستشارة. تحقق من اتصال الإنترنت وحاول مرة أخرى.'
}

export function MeetingStatus({ loading, error, onRetry }) {
  if (loading) return <p role="status" className="rounded-2xl bg-white p-6 text-center text-wanas-muted">جاري الاتصال بالاستشارة...</p>
  if (!error) return null
  return (
    <section role="alert" className="rounded-2xl border border-wanas-line bg-white p-6 text-center">
      <p className="text-[#8F433C]">{error}</p>
      <button type="button" className={`${buttonClass} mt-4`} onClick={onRetry}>إعادة المحاولة</button>
    </section>
  )
}

function MeetingRoom({ bookingId, canEnd, onLeave }) {
  const call = useCall()
  const { useParticipants, useCallCallingState, useCameraState, useMicrophoneState } = useCallStateHooks()
  const participants = useParticipants()
  const callingState = useCallCallingState()
  const { isMute: cameraMuted } = useCameraState()
  const { isMute: microphoneMuted } = useMicrophoneState()
  const [error, setError] = useState('')
  const [ending, setEnding] = useState(false)
  const [deviceBusy, setDeviceBusy] = useState(false)

  async function toggleDevice(device) {
    setError('')
    setDeviceBusy(true)
    try {
      await device.toggle()
    } catch {
      setError('تعذر تشغيل الجهاز. تحقق من أذونات الكاميرا والميكروفون في المتصفح.')
    } finally {
      setDeviceBusy(false)
    }
  }

  async function endMeeting() {
    if (!window.confirm('هل تريد إنهاء الاستشارة لكلا المشاركين؟')) return
    setEnding(true)
    setError('')
    try {
      await api.post(`/bookings/${bookingId}/meeting/end`)
      onLeave()
    } catch (requestError) {
      setError(meetingError(requestError))
    } finally {
      setEnding(false)
    }
  }

  const connected = callingState === CallingState.JOINED
  const reconnecting = callingState === CallingState.RECONNECTING || callingState === CallingState.JOINING
  const connectionFailed = callingState === CallingState.RECONNECTING_FAILED || callingState === CallingState.OFFLINE
  const left = callingState === CallingState.LEFT

  return (
    <section className="space-y-4" dir="rtl" lang="ar">
      {connected && participants.length < 2 && <p className="rounded-xl bg-white p-3 text-center text-wanas-muted" role="status">بانتظار انضمام المشارك الآخر...</p>}
      {reconnecting && <p className="rounded-xl bg-white p-3 text-center text-wanas-muted" role="status">جاري الاتصال مجددًا...</p>}
      {connectionFailed && <p className="rounded-xl bg-white p-3 text-center text-[#8F433C]" role="alert">انقطع الاتصال. يمكنك المغادرة ثم محاولة الانضمام مجددًا.</p>}
      {left && <p className="rounded-xl bg-white p-3 text-center text-wanas-muted" role="status">انتهت الاستشارة أو غادرت الاتصال.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {participants.map((participant) => (
          <div key={participant.sessionId} className="min-w-0 overflow-hidden rounded-2xl bg-[#241A28] p-2 text-white">
            <div className="aspect-video min-h-32 overflow-hidden rounded-xl">
              <ParticipantView participant={participant} ParticipantViewUI={null} />
            </div>
            <p className="px-2 py-2 text-sm font-semibold">{participant.isLocalParticipant ? 'أنت' : 'المشارك الآخر'}</p>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="rounded-xl bg-[#FFF4F1] p-3 text-[#8F433C]">{error}</p>}
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white p-4">
        <button className={buttonClass} type="button" disabled={!connected || deviceBusy} aria-pressed={!cameraMuted} onClick={() => toggleDevice(call.camera)}>
          {cameraMuted ? 'تشغيل الكاميرا' : 'إيقاف الكاميرا'}
        </button>
        <button className={buttonClass} type="button" disabled={!connected || deviceBusy} aria-pressed={!microphoneMuted} onClick={() => toggleDevice(call.microphone)}>
          {microphoneMuted ? 'تشغيل الميكروفون' : 'كتم الميكروفون'}
        </button>
        <button className={buttonClass} type="button" onClick={onLeave}>مغادرة الاستشارة</button>
        {canEnd && !left && <button className="min-h-11 rounded-xl bg-[#8F433C] px-4 py-2 font-bold text-white disabled:opacity-50" type="button" disabled={ending} onClick={endMeeting}>
          {ending ? 'جاري الإنهاء...' : 'إنهاء الاستشارة للجميع'}
        </button>}
      </div>
    </section>
  )
}

export default function OnlineMeetingPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const role = useSelector((state) => state.auth.user?.role)
  const backPath = role === 'specialist' ? `/specialist/bookings/${id}` : '/account/member/bookings'
  const [connection, setConnection] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let current = true
    let client
    let call
    let timer
    let cleaned = false

    async function cleanup() {
      if (cleaned) return
      cleaned = true
      if (call) await call.leave().catch(() => {})
      if (client) await client.disconnectUser().catch(() => {})
    }

    async function connect() {
      setLoading(true)
      setError('')
      setConnection(null)
      try {
        if (!/^\d+$/.test(id || '')) throw new Error('Invalid booking')
        const response = await api.post(`/bookings/${id}/meeting/join`)
        if (!current) return
        const access = response.data?.data
        let initialToken = access.token

        client = new StreamVideoClient({
          apiKey: access.apiKey,
          user: { id: access.userId },
          tokenProvider: async () => {
            if (initialToken) {
              const token = initialToken
              initialToken = null
              return token
            }
            // Laravel rechecks booking ownership, payment, cancellation and time.
            const refreshed = await api.post(`/bookings/${id}/meeting/join`)
            if (!current) throw new Error('Meeting closed')
            return refreshed.data.data.token
          },
        })
        call = client.call(access.callType, access.callId)
        await call.camera.disable()
        await call.microphone.disable()
        await call.join({ create: false })
        if (!current) {
          // A navigation during join still releases media and the SDK connection.
          cleaned = false
          await cleanup()
          return
        }
        setConnection({ client, call, canEnd: access.canEnd })
        timer = window.setInterval(async () => {
          if (!current) return
          try {
            const status = await api.get(`/bookings/${id}/meeting`)
            if (current && status.data?.data?.canJoin !== true) {
              window.clearInterval(timer)
              await cleanup()
              if (current) {
                setConnection(null)
                setError('انتهت الاستشارة أو لم يعد الانضمام إليها متاحًا.')
              }
            }
          } catch (requestError) {
            if (current && [401, 403, 404].includes(requestError.response?.status)) {
              window.clearInterval(timer)
              await cleanup()
              if (current) {
                setConnection(null)
                setError(meetingError(requestError))
              }
            }
          }
        }, 15000)
      } catch (requestError) {
        await cleanup()
        if (current) setError(meetingError(requestError))
      } finally {
        if (current) setLoading(false)
      }
    }

    connect()
    return () => {
      current = false
      window.clearInterval(timer)
      cleanup()
    }
  }, [id, retry])

  function leave() {
    navigate(backPath, { replace: true })
  }

  return (
    <main dir="rtl" lang="ar" className="min-h-screen bg-wanas-cream px-4 py-6 text-wanas-ink sm:px-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link to={backPath} className="inline-block font-semibold text-wanas-plum hover:text-wanas-coral">العودة إلى الحجوزات</Link>
        <h1 className="text-2xl font-extrabold text-wanas-plum sm:text-3xl">الاستشارة عبر الإنترنت</h1>
        <MeetingStatus loading={loading} error={error} onRetry={() => setRetry((count) => count + 1)} />
        {connection && (
          <StreamVideo client={connection.client}>
            <StreamCall call={connection.call}>
              <StreamTheme>
                <MeetingRoom bookingId={id} canEnd={connection.canEnd} onLeave={leave} />
              </StreamTheme>
            </StreamCall>
          </StreamVideo>
        )}
      </div>
    </main>
  )
}
