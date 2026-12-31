import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { formatNotificationDate, formatNotificationNumber, getNotificationLink } from '../src/components/notifications/notificationUtils.js'

let server
let cacheDir
let tempRoot
let BellButton
let Dropdown
let List
let api
let service

before(async () => {
  tempRoot = await realpath(tmpdir())
  cacheDir = await mkdtemp(join(tempRoot, 'wanas-notification-components-'))
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false, cacheDir, plugins: [react()],
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })
  const bell = await server.ssrLoadModule('/src/components/notifications/NotificationBell.jsx')
  BellButton = bell.NotificationBellButton
  Dropdown = bell.NotificationDropdown
  List = (await server.ssrLoadModule('/src/components/notifications/NotificationList.jsx')).default
  api = (await server.ssrLoadModule('/src/services/axios.js')).default
  service = await server.ssrLoadModule('/src/services/notifications.js')
})

after(async () => {
  try {
    await server?.close()
  } finally {
    if (cacheDir) {
      const resolved = await realpath(cacheDir)
      if (dirname(resolved) === tempRoot && basename(resolved).startsWith('wanas-notification-components-')) {
        await rm(resolved, { recursive: true, force: true })
      }
    }
  }
})

const noop = () => {}
const item = { id: 7, isRead: false, message: 'رسالة اختبار', link: '/groups/12', created_at: '2026-12-31T12:00:00Z' }
const render = (Component, props) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Component, props)))

test('unread badge is omitted at zero and uses Arabic-Indic digits when positive', () => {
  assert.doesNotMatch(render(BellButton, { unreadCount: 0, open: false }), /notification-badge/)
  const html = render(BellButton, { unreadCount: 12, open: true, controls: 'dropdown' })
  assert.match(html, /notification-badge/)
  assert.match(html, /١٢/)
  assert.match(html, /aria-expanded="true"/)
  assert.match(html, /aria-controls="dropdown"/)
})

test('dropdown is RTL, responsive and links to the full notifications page', () => {
  const html = render(Dropdown, { id: 'dropdown', notifications: [item], onSelect: noop, onRetry: noop, onClose: noop })
  assert.match(html, /dir="rtl" lang="ar"/)
  assert.match(html, /max-\[900px\]:fixed/)
  assert.match(html, /href="\/notifications"/)
  assert.match(html, /رسالة اختبار/)
  assert.match(html, /غير مقروء/)
})

test('notification loading, empty and error states are distinct and accessible', () => {
  assert.match(render(List, { loading: true }), /role="status"/)
  assert.match(render(List, {}), /لا توجد إشعارات حتى الآن/)
  const error = render(List, { error: true, onRetry: noop })
  assert.match(error, /role="alert"/)
  assert.match(error, /إعادة المحاولة/)
})

test('notification list offers individual marking only for unread items and handles unavailable links', () => {
  const html = render(List, { notifications: [item, { ...item, id: 8, isRead: true, link: 'https://example.test' }], onSelect: noop, onMarkRead: noop })
  assert.equal((html.match(/تحديد كمقروء/g) || []).length, 1)
  assert.match(html, /الرابط غير متاح/)
  assert.match(html, /datetime="2026-12-31T12:00:00Z"/i)
  assert.match(html, /٢٠٢٦/)
})

test('stored links are limited to actual frontend routes and never external or API paths', () => {
  for (const value of ['/groups/12', '/events/3', '/events', '/account/member/groups', '/admin/dashboard']) {
    assert.equal(getNotificationLink(value), value)
  }
  for (const value of [null, '', '/api/admin/dashboard', '//evil.test', 'javascript:alert(1)', '/events/abc', '/unknown', '/events/12/other', '/\\evil.test']) {
    assert.equal(getNotificationLink(value), null)
  }
  assert.equal(formatNotificationNumber(12), '١٢')
  assert.equal(formatNotificationDate(null), 'التاريخ غير متاح')
})

test('notification API requests use only the existing endpoints and successful mutations signal a badge refresh', async () => {
  const requests = []
  const oldAdapter = api.defaults.adapter
  const oldWindow = globalThis.window
  const target = new EventTarget()
  globalThis.window = target
  let refreshes = 0
  target.addEventListener(service.notificationsChangedEvent, () => { refreshes += 1 })
  api.defaults.adapter = async (config) => {
    requests.push([config.method, config.url, config.params])
    return {
      config, status: 200, statusText: 'OK', headers: {},
      data: { status: 'success', data: config.url.endsWith('unread-count') ? { unreadCount: 3 } : { data: [item], last_page: 2 } },
    }
  }
  try {
    assert.equal((await service.getNotifications(1, 5)).data[0].id, item.id)
    assert.equal(await service.getUnreadCount(), 3)
    await service.markNotificationRead(item.id)
    await service.markAllNotificationsRead()
    assert.equal(refreshes, 2)
    assert.deepEqual(requests, [
      ['get', '/notifications', { page: 1, per_page: 5 }],
      ['get', '/notifications/unread-count', undefined],
      ['patch', '/notifications/7/read', undefined],
      ['patch', '/notifications/read-all', undefined],
    ])
  } finally {
    api.defaults.adapter = oldAdapter
    if (oldWindow === undefined) delete globalThis.window
    else globalThis.window = oldWindow
  }
})
