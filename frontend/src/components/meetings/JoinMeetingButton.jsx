import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/axios.js'

export function JoinMeetingLink({ bookingId, eligibility }) {
  if (eligibility?.canJoin !== true) return null

  return (
    <Link
      className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-wanas-plum px-4 py-2 text-sm font-bold text-white hover:bg-wanas-coral"
      to={`/bookings/${bookingId}/meeting`}
    >
      انضم إلى الاستشارة
    </Link>
  )
}

export default function JoinMeetingButton({ booking }) {
  const initial = booking.meetingEligibility
  const [checked, setChecked] = useState(null)
  const eligibility = checked && checked.initial === initial ? checked.value : initial

  useEffect(() => {
    if (booking.consultationMode !== 'online' || !initial) return

    let current = true
    let timer
    let checking = false

    async function refresh() {
      if (!current || checking || document.visibilityState === 'hidden') return
      checking = true
      try {
        const response = await api.get(`/bookings/${booking.id}/meeting`)
        if (current) setChecked({ initial, value: response.data?.data })
      } catch {
        if (current) setChecked({ initial, value: { canJoin: false } })
      } finally {
        checking = false
      }
    }

    const opensAt = Date.parse(initial.opensAt)
    const closesAt = Date.parse(initial.closesAt)
    function schedule() {
      const now = Date.now()
      if (now >= closesAt) {
        refresh()
        return
      }
      if (now >= opensAt) {
        refresh()
        timer = window.setTimeout(schedule, Math.min(30000, closesAt - now))
      } else {
        timer = window.setTimeout(schedule, Math.min(opensAt - now, 2147483647))
      }
    }

    schedule()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      current = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [booking.id, booking.consultationMode, initial])

  return <JoinMeetingLink bookingId={booking.id} eligibility={eligibility} />
}
