import { useState } from 'react'
import { isPickerTimeAllowed } from '../../utils/ammanDateTime.js'

const locale = 'ar-JO-u-ca-gregory-nu-latn'
const monthFormatter = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const weekdayFormatter = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
const fieldClass = 'rounded-xl border border-wanas-line bg-white px-4 py-3 font-normal text-wanas-ink'

function dateKey(date) {
  return date.toISOString().slice(0, 10)
}

function monthStart(key) {
  return new Date(`${key.slice(0, 7)}-01T00:00:00Z`)
}

function GregorianDateTimeField({ label, value, onChange, minDate, minTime, error, disabled = false }) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => monthStart(value || minDate))
  const [date = '', time = ''] = value.split('T')
  const dateAllowed = Boolean(date && date >= minDate)
  const timeAllowed = isPickerTimeAllowed(date, time, minDate, minTime)
  const [hour = '', minute = ''] = timeAllowed ? time.split(':') : []
  const minimumTime = date === minDate ? minTime : '00:00'
  const minimumMinute = Number(minimumTime.slice(3))
  const year = month.getUTCFullYear()
  const monthIndex = month.getUTCMonth()
  const offset = month.getUTCDay()
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const previous = new Date(Date.UTC(year, monthIndex - 1, 1))
  const next = new Date(Date.UTC(year, monthIndex + 1, 1))

  function selectDate(key) {
    const chosenTime = time || '09:00'
    onChange(`${key}T${key === minDate && chosenTime < minTime ? minTime : chosenTime}`)
    setOpen(false)
  }

  function selectHour(event) {
    const selectedHour = event.target.value
    const selectedMinute = selectedHour === minimumTime.slice(0, 2) && Number(minute) < minimumMinute
      ? minimumTime.slice(3)
      : minute || '00'
    onChange(`${date}T${selectedHour}:${selectedMinute}`)
  }

  function selectMinute(event) {
    onChange(`${date}T${hour}:${event.target.value}`)
  }

  const constraintError = date && !dateAllowed
    ? 'اختر تاريخاً مسموحاً ابتداءً من التاريخ المحدد.'
    : date && !timeAllowed ? 'اختر وقتاً لا يسبق الحد الأدنى المسموح.' : ''

  return (
    <div className="relative text-sm font-semibold text-wanas-plum">
      <span>{label} <span className="text-wanas-coral">*</span></span>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={`${fieldClass} flex-1 text-start`}
          aria-expanded={open}
          disabled={disabled}
          onClick={() => {
            if (!open) setMonth(monthStart(date || minDate))
            setOpen(!open)
          }}
        >
          {date ? <span dir="ltr">{date}</span> : 'اختر التاريخ الميلادي'}
        </button>
        <div className="flex items-center gap-1" dir="ltr">
          <select aria-label={`${label}، الساعة`} className={fieldClass} value={hour} disabled={disabled || !dateAllowed} onChange={selectHour}>
            <option value="" disabled>HH</option>
            {Array.from({ length: 24 }, (_, index) => {
              const text = String(index).padStart(2, '0')
              return <option key={text} value={text} disabled={!isPickerTimeAllowed(date, `${text}:59`, minDate, minTime)}>{text}</option>
            })}
          </select>
          <span aria-hidden="true">:</span>
          <select aria-label={`${label}، الدقيقة`} className={fieldClass} value={minute} disabled={disabled || !hour} onChange={selectMinute}>
            <option value="" disabled>MM</option>
            {Array.from({ length: 60 }, (_, index) => {
              const text = String(index).padStart(2, '0')
              return <option key={text} value={text} disabled={!isPickerTimeAllowed(date, `${hour}:${text}`, minDate, minTime)}>{text}</option>
            })}
          </select>
        </div>
      </div>
      {open && !disabled && (
        <div className="absolute z-10 mt-2 w-full max-w-sm rounded-2xl border border-wanas-line bg-white p-4 shadow-lg" onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <button type="button" className="rounded-lg border px-3 py-1 disabled:opacity-40" aria-label="الشهر السابق" disabled={dateKey(previous).slice(0, 7) < minDate.slice(0, 7)} onClick={() => setMonth(previous)}>‹</button>
            <span>{monthFormatter.format(month)}</span>
            <button type="button" className="rounded-lg border px-3 py-1" aria-label="الشهر التالي" onClick={() => setMonth(next)}>›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: 7 }, (_, index) => (
              <span className="py-1 text-xs text-wanas-muted" key={index}>{weekdayFormatter.format(new Date(Date.UTC(2024, 0, 7 + index)))}</span>
            ))}
            {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
            {Array.from({ length: days }, (_, index) => {
              const key = dateKey(new Date(Date.UTC(year, monthIndex, index + 1)))
              return (
                <button type="button" key={key} disabled={key < minDate} aria-pressed={key === date}
                  className={`rounded-lg py-2 disabled:opacity-30 ${key === date ? 'bg-wanas-plum text-white' : 'hover:bg-wanas-cream'}`}
                  onClick={() => selectDate(key)}>{index + 1}</button>
              )
            })}
          </div>
        </div>
      )}
      <span className="mt-1 block text-xs font-normal text-wanas-muted">التوقيت بتوقيت الأردن</span>
      {disabled && <span className="mt-1 block text-xs font-normal text-wanas-muted">اختر موعد البداية أولاً.</span>}
      {constraintError && <span className="mt-1 block text-xs text-red-700" role="alert">{constraintError}</span>}
      {error && <span className="mt-1 block text-xs text-red-700" role="alert">{error}</span>}
    </div>
  )
}

export default GregorianDateTimeField
