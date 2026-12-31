import { formatNotificationDate, getNotificationLink } from './notificationUtils.js'

function NotificationList({
  notifications = [], loading = false, error = false, busy = false,
  onSelect, onMarkRead, onRetry,
}) {
  if (loading) {
    return <p className="p-6 text-center text-sm text-wanas-muted" role="status">جاري تحميل الإشعارات...</p>
  }

  if (error) {
    return (
      <div className="rounded-xl bg-[#fff4f1] p-4 text-sm text-[#8f433c]" role="alert">
        <p>تعذر تحميل الإشعارات. حاول مرة أخرى.</p>
        <button type="button" onClick={onRetry} className="mt-2 min-h-11 font-bold underline">إعادة المحاولة</button>
      </div>
    )
  }

  if (notifications.length === 0) {
    return <p className="p-6 text-center text-sm leading-7 text-wanas-muted">لا توجد إشعارات حتى الآن.</p>
  }

  return (
    <ul className="divide-y divide-wanas-line" aria-label="قائمة الإشعارات">
      {notifications.map((notification) => {
        const link = getNotificationLink(notification.link)
        return (
          <li key={notification.id} className={`min-w-0 p-3 sm:p-4 ${notification.isRead ? 'bg-white' : 'bg-wanas-cream'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-2 text-xs font-semibold ${notification.isRead ? 'text-wanas-muted' : 'text-wanas-plum'}`}>
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${notification.isRead ? 'bg-wanas-lavender' : 'bg-wanas-coral'}`} />
                {notification.isRead ? 'مقروء' : 'غير مقروء'}
              </span>
              <time className="text-xs text-wanas-muted" dateTime={notification.created_at}>
                {formatNotificationDate(notification.created_at)}
              </time>
            </div>
            <button
              type="button"
              className={`mt-1 block min-h-11 w-full break-words text-right leading-7 text-wanas-ink disabled:cursor-default ${notification.isRead ? 'font-normal' : 'font-semibold'} ${link ? 'hover:text-wanas-plum hover:underline' : ''}`}
              onClick={() => onSelect(notification)}
              disabled={busy || (notification.isRead && !link)}
            >
              {notification.message}
            </button>
            {notification.link && !link && <p className="mt-1 text-xs text-wanas-muted">الرابط غير متاح</p>}
            {onMarkRead && !notification.isRead && (
              <button
                type="button"
                className="mt-1 min-h-11 rounded-lg px-2 text-sm font-semibold text-wanas-plum hover:bg-white hover:underline disabled:opacity-50"
                onClick={() => onMarkRead(notification)}
                disabled={busy}
              >
                تحديد كمقروء
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default NotificationList
