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

let server
let cacheDir
let tempRoot
let JoinMeetingLink
let MeetingStatus

before(async () => {
  tempRoot = await realpath(tmpdir())
  cacheDir = await mkdtemp(join(tempRoot, 'wanas-meeting-test-'))
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false, cacheDir, plugins: [react()],
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })
  JoinMeetingLink = (await server.ssrLoadModule('/src/components/meetings/JoinMeetingButton.jsx')).JoinMeetingLink
  MeetingStatus = (await server.ssrLoadModule('/src/pages/OnlineMeetingPage.jsx')).MeetingStatus
})

after(async () => {
  await server?.close()
  if (cacheDir) {
    const resolved = await realpath(cacheDir)
    if (dirname(resolved) === tempRoot && basename(resolved).startsWith('wanas-meeting-test-')) {
      await rm(resolved, { recursive: true, force: true })
    }
  }
})

const render = (Component, props) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Component, props)))

test('join link is shown only when the backend explicitly allows joining', () => {
  for (const eligibility of [undefined, null, {}, { canJoin: false }, { canJoin: 'true' }]) {
    assert.equal(render(JoinMeetingLink, { bookingId: 5, eligibility }), '')
  }
  const html = render(JoinMeetingLink, { bookingId: 5, eligibility: { canJoin: true } })
  assert.match(html, /href="\/bookings\/5\/meeting"/)
  assert.match(html, /انضم إلى الاستشارة/)
  assert.match(html, /min-h-11/)
})

test('the Arabic meeting loading and error states are accessible', () => {
  const loading = render(MeetingStatus, { loading: true })
  assert.match(loading, /role="status"/)
  assert.match(loading, /جاري الاتصال بالاستشارة/)
  const error = render(MeetingStatus, { error: 'تعذر الاتصال', onRetry: () => {} })
  assert.match(error, /role="alert"/)
  assert.match(error, /إعادة المحاولة/)
  assert.equal(render(MeetingStatus, {}), '')
})
