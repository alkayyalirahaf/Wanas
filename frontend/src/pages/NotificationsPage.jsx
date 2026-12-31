import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import FacilitatorLayout from '../components/layout/FacilitatorLayout.jsx'
import SpecialistLayout from '../components/layout/SpecialistLayout.jsx'
import AdminLayout from '../components/admin/AdminLayout.jsx'
import NotificationList from '../components/notifications/NotificationList.jsx'
import { formatNotificationNumber, getNotificationLink } from '../components/notifications/notificationUtils.js'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notifications.js'

function NotificationsInbox() {
  const navigate = useNavigate()
  const actionBusy = useRef(false)
  const [notifications, setNotifications] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadNotifications() {
      try {
        const data = await getNotifications(page, 10, controller.signal)
        if (controller.signal.aborted) return
        setNotifications(data.data)
        setLastPage(data.last_page || 1)
        setError(false)
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadNotifications()
    return () => controller.abort()
  }, [page, retry])

  function changePage(nextPage) {
    if (nextPage < 1 || nextPage > lastPage || nextPage === page) return
    setActionError('')
    setLoading(true)
    setPage(nextPage)
  }

  function retryLoad() {
    setLoading(true)
    setRetry((value) => value + 1)
  }

  async function readNotification(notification, followLink = false) {
    if (actionBusy.current) return
    actionBusy.current = true
    setBusy(true)
    setActionError('')
    try {
      if (!notification.isRead) {
        await markNotificationRead(notification.id)
        setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, isRead: true } : item))
      }
      const link = getNotificationLink(notification.link)
      if (followLink && link) navigate(link)
    } catch {
      setActionError('تعذر تحديد الإشعار كمقروء. حاول مرة أخرى.')
    } finally {
      actionBusy.current = false
      setBusy(false)
    }
  }

  async function readAll() {
    if (actionBusy.current) return
    actionBusy.current = true
    setBusy(true)
    setActionError('')
    try {
      await markAllNotificationsRead()
      setNotifications((items) => items.map((item) => ({ ...item, isRead: true })))
    } catch {
      setActionError('تعذر تحديد جميع الإشعارات كمقروءة. حاول مرة أخرى.')
    } finally {
      actionBusy.current = false
      setBusy(false)
    }
  }

  return (
    <section dir="rtl" lang="ar" className="mx-auto min-h-[65vh] max-w-3xl px-4 py-8 text-wanas-ink sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-wanas-plum">الإشعارات</h1>
          <p className="mt-2 leading-7 text-wanas-muted">تابع آخر التحديثات والإشعارات الخاصة بك.</p>
        </div>
        <button type="button" onClick={readAll} disabled={busy || loading || error || notifications.length === 0} className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 text-sm font-bold text-wanas-plum hover:border-wanas-coral disabled:opacity-50">تحديد الكل كمقروء</button>
      </header>
      {actionError && <p className="mt-4 rounded-xl bg-[#fff4f1] p-4 text-sm text-[#8f433c]" role="alert">{actionError}</p>}
      <div className="mt-6 overflow-hidden rounded-2xl border border-wanas-line bg-white shadow-sm">
        <NotificationList notifications={notifications} loading={loading} error={error} busy={busy} onSelect={(notification) => readNotification(notification, true)} onMarkRead={readNotification} onRetry={retryLoad} />
      </div>

      {!loading && !error && lastPage > 1 && (
        <nav className="mt-5 flex flex-wrap items-center justify-center gap-3" aria-label="صفحات الإشعارات">
          <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold text-wanas-plum disabled:opacity-50" type="button" onClick={() => changePage(page - 1)} disabled={busy || page <= 1}>السابق</button>
          <span className="text-sm text-wanas-muted">صفحة {formatNotificationNumber(page)} من {formatNotificationNumber(lastPage)}</span>
          <button className="min-h-11 rounded-xl border border-wanas-line bg-white px-4 py-2 font-semibold text-wanas-plum disabled:opacity-50" type="button" onClick={() => changePage(page + 1)} disabled={busy || page >= lastPage}>التالي</button>
        </nav>
      )}
    </section>
  )
}

function NotificationsPage() {
  const user = useSelector((state) => state.auth.user)
  const Layout = user?.role === 'admin' ? AdminLayout
    : user?.role === 'specialist' ? SpecialistLayout
      : user?.role === 'facilitator' ? FacilitatorLayout : PublicLayout

  return <Layout><NotificationsInbox key={user?.id} /></Layout>
}

export default NotificationsPage
