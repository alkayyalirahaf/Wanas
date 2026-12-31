import api from './axios.js'

export const notificationsChangedEvent = 'wanas:notifications-changed'

export async function getNotifications(page = 1, perPage = 10, signal) {
  const response = await api.get('/notifications', {
    params: { page, per_page: perPage },
    signal,
  })
  return response.data.data
}

export async function getUnreadCount(signal) {
  const response = await api.get('/notifications/unread-count', { signal })
  return Number(response.data.data.unreadCount) || 0
}

export async function markNotificationRead(id) {
  await api.patch(`/notifications/${id}/read`)
  window.dispatchEvent(new Event(notificationsChangedEvent))
}

export async function markAllNotificationsRead() {
  await api.patch('/notifications/read-all')
  window.dispatchEvent(new Event(notificationsChangedEvent))
}
