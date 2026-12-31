import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { getNotifications, getUnreadCount, markNotificationRead, notificationsChangedEvent } from '../../services/notifications.js'
import NotificationList from './NotificationList.jsx'
import { formatNotificationNumber, getNotificationLink } from './notificationUtils.js'

export function NotificationBellButton({ unreadCount, open, controls, onClick, buttonRef }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-wanas-line bg-white text-wanas-plum transition hover:border-wanas-coral hover:text-wanas-coral focus-visible:outline-2 focus-visible:outline-wanas-plum"
      aria-label={unreadCount > 0 ? `الإشعارات، ${formatNotificationNumber(unreadCount)} غير مقروءة` : 'الإشعارات'}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onClick}
    >
      <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      {unreadCount > 0 && (
        <span data-testid="notification-badge" className="absolute -top-1 -left-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-wanas-coral px-1 text-xs font-bold text-white">
          {formatNotificationNumber(unreadCount)}
        </span>
      )}
    </button>
  )
}

export function NotificationDropdown({ id, align = 'left', notifications, loading, error, busy, actionError, onSelect, onRetry, onClose }) {
  return (
    <section
      id={id}
      dir="rtl"
      lang="ar"
      aria-label="أحدث الإشعارات"
      className={`absolute top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-wanas-line bg-white text-right shadow-lg max-[900px]:fixed max-[900px]:inset-x-4 max-[900px]:top-[76px] max-[900px]:mt-0 max-[900px]:w-auto ${align === 'right' ? 'right-0' : 'left-0'}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-wanas-line px-4 py-3">
        <h2 className="font-bold text-wanas-plum">الإشعارات</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق الإشعارات" className="grid size-9 place-items-center rounded-lg text-xl text-wanas-muted hover:bg-wanas-cream">×</button>
      </div>
      {actionError && <p role="alert" className="bg-[#fff4f1] px-3 py-2 text-sm text-[#8f433c]">{actionError}</p>}
      <div className="max-h-[min(60vh,28rem)] overflow-y-auto">
        <NotificationList notifications={notifications} loading={loading} error={error} busy={busy} onSelect={onSelect} onRetry={onRetry} />
      </div>
      <Link to="/notifications" onClick={onClose} className="block border-t border-wanas-line p-4 text-center text-sm font-bold text-wanas-plum hover:bg-wanas-cream">عرض جميع الإشعارات</Link>
    </section>
  )
}

function AuthenticatedBell({ align }) {
  const navigate = useNavigate()
  const dropdownId = useId()
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const listRequest = useRef(null)
  const actionBusy = useRef(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let request = null

    async function refreshCount(force = false) {
      if (request && !force) return
      request?.abort()
      const controller = new AbortController()
      request = controller
      try {
        const count = await getUnreadCount(controller.signal)
        if (!controller.signal.aborted) setUnreadCount(count)
      } catch {
        // Keep the last successful count if the network is unavailable.
      } finally {
        if (request === controller) request = null
      }
    }

    function refreshOnReturn() {
      if (!document.hidden) refreshCount()
    }
    const refreshAfterRead = () => refreshCount(true)

    refreshCount()
    window.addEventListener('focus', refreshOnReturn)
    document.addEventListener('visibilitychange', refreshOnReturn)
    window.addEventListener(notificationsChangedEvent, refreshAfterRead)
    return () => {
      request?.abort()
      window.removeEventListener('focus', refreshOnReturn)
      document.removeEventListener('visibilitychange', refreshOnReturn)
      window.removeEventListener(notificationsChangedEvent, refreshAfterRead)
    }
  }, [])

  useEffect(() => () => listRequest.current?.abort(), [])

  useEffect(() => {
    if (!open) return

    function handlePointer(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKey(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  async function loadLatest() {
    listRequest.current?.abort()
    const controller = new AbortController()
    listRequest.current = controller
    setLoading(true)
    setError(false)
    setActionError('')
    try {
      const data = await getNotifications(1, 5, controller.signal)
      if (!controller.signal.aborted) setNotifications(data.data)
    } catch {
      if (!controller.signal.aborted) setError(true)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  function closeDropdown() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function toggleDropdown() {
    if (open) {
      closeDropdown()
      return
    }
    setOpen(true)
    loadLatest()
  }

  async function selectNotification(notification) {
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
      if (link) {
        setOpen(false)
        navigate(link)
      }
    } catch {
      setActionError('تعذر تحديد الإشعار كمقروء. حاول مرة أخرى.')
    } finally {
      actionBusy.current = false
      setBusy(false)
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0" dir="rtl">
      <NotificationBellButton unreadCount={unreadCount} open={open} controls={dropdownId} onClick={toggleDropdown} buttonRef={buttonRef} />
      {open && (
        <NotificationDropdown id={dropdownId} align={align} notifications={notifications} loading={loading} error={error} busy={busy} actionError={actionError} onSelect={selectNotification} onRetry={loadLatest} onClose={closeDropdown} />
      )}
    </div>
  )
}

function NotificationBell({ align = 'left' }) {
  const { isAuthenticated, user } = useSelector((state) => state.auth)
  if (!isAuthenticated || !user) return null
  return <AuthenticatedBell key={user.id} align={align} />
}

export default NotificationBell
