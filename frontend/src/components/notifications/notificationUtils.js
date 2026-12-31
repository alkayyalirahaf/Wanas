const numberFormatter = new Intl.NumberFormat('ar-JO-u-nu-arab')
const dateFormatter = new Intl.DateTimeFormat('ar-JO-u-nu-arab', {
  timeZone: 'Asia/Amman',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export const formatNotificationNumber = (value) => numberFormatter.format(value)

export function formatNotificationDate(value) {
  if (!value) return 'التاريخ غير متاح'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'التاريخ غير متاح' : dateFormatter.format(date)
}

// Accept existing Wanas frontend destinations only. Legacy API URLs,
// unknown routes, missing links and external URLs are not navigable.
export function getNotificationLink(link) {
  if (typeof link !== 'string') return null
  if (/^\/(groups|events|specialists)(\/[1-9]\d*)?$/.test(link)) return link

  const validPaths = [
    '/account/profile',
    '/account/member/groups',
    '/account/member/events',
    '/account/member/bookings',
    '/account/member/facilitator-application',
    '/member/dashboard',
    '/facilitator/dashboard',
    '/facilitator/groups',
    '/facilitator/requests',
    '/facilitator/events',
    '/facilitator/reviews',
    '/specialist/dashboard',
    '/specialist/profile',
    '/specialist/events',
    '/specialist/bookings',
    '/specialist/reviews',
    '/admin/dashboard',
  ]
  return validPaths.includes(link) ? link : null
}
