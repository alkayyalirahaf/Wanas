const formatter = new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn', {
  timeZone: 'Asia/Amman',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function toAmmanInput(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value: part }) => [type, part]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

function wallTimeNumber(value) {
  return Date.parse(`${value}Z`)
}

// Resolve a Jordan wall time using the timezone database, independent of the browser zone.
export function fromAmmanInput(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN
  const wall = wallTimeNumber(value)
  if (!Number.isFinite(wall)) return NaN
  let instant = wall
  for (let i = 0; i < 3; i += 1) {
    const displayed = wallTimeNumber(toAmmanInput(instant))
    instant += wall - displayed
  }
  return toAmmanInput(instant) === value ? instant : NaN
}

export function earliestEndInput(start, earliestStart) {
  const startInstant = fromAmmanInput(start)
  const afterStart = Number.isFinite(startInstant) ? toAmmanInput(startInstant + 60000) : ''
  return afterStart > earliestStart ? afterStart : earliestStart
}

export function isPickerTimeAllowed(date, time, minDate, minTime) {
  return Boolean(date && date >= minDate && time && (date !== minDate || time >= minTime))
}
