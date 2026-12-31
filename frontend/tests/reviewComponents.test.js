import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { formatReviewNumber, formatReviewRating } from '../src/components/reviews/reviewNumbers.js'

let server
let cacheDir
let tempRoot
let Stars
let Card
let Form
let List
let BookingActions
let AdminCard
let Pagination
let ReportDialog
let ReportButton
let ReportableCards
let AdminReportDetails

before(async () => {
  tempRoot = await realpath(tmpdir())
  cacheDir = await mkdtemp(join(tempRoot, 'wanas-review-components-'))
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    cacheDir,
    plugins: [react()],
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })

  const load = async (name) => (await server.ssrLoadModule(`/src/components/reviews/${name}.jsx`)).default
  Stars = await load('ReviewStars')
  Card = await load('ReviewCard')
  Form = await load('ReviewForm')
  List = await load('ReviewList')
  BookingActions = await load('BookingReviewActions')
  AdminCard = await load('AdminReviewCard')
  Pagination = await load('ReviewPagination')
  ReportableCards = await load('ReportableReviewCards')
  ReportDialog = (await server.ssrLoadModule('/src/components/reports/ReportDialog.jsx')).default
  ReportButton = (await server.ssrLoadModule('/src/components/reports/ReportButton.jsx')).default
  AdminReportDetails = (await server.ssrLoadModule('/src/components/admin/AdminReportDetails.jsx')).default
})

after(async () => {
  try {
    await server?.close()
  } finally {
    if (cacheDir) {
      const resolved = await realpath(cacheDir)
      if (dirname(resolved) === tempRoot && basename(resolved).startsWith('wanas-review-components-')) {
        await rm(resolved, { recursive: true, force: true })
      }
    }
  }
})

const render = (Component, props) => renderToStaticMarkup(createElement(Component, props))
const review = {
  id: 12,
  rating: 4,
  comment: 'Example public comment',
  created_at: '2026-12-31T12:00:00Z',
  reviewer: { name: 'Example member', profileImageUrl: '/reviewer.png' },
}

test('read-only stars display fractional averages without input controls', () => {
  const html = render(Stars, { value: 3.5 })
  assert.match(html, /role="img"/)
  assert.match(html, /width:70%/)
  assert.doesNotMatch(html, /type="radio"/)
})

test('editable stars render five accessible choices and select the supplied rating', () => {
  const html = render(Stars, { value: 4, onChange: () => {} })
  const inputs = html.match(/<input[^>]*>/g)
  assert.equal(inputs.length, 5)
  const selected = inputs.find((input) => input.includes('checked=""'))
  assert.match(selected, /value="4"/)
  assert.match(html, /role="radiogroup"/)
})

test('group cards show only provided reviewer name and profile image with a deleted-account fallback', () => {
  const html = render(Card, { review, showReviewer: true })
  assert.match(html, /Example member/)
  assert.match(html, /\/reviewer\.png/)
  assert.match(html, /Example public comment/)
  assert.match(html, /<time datetime="2026-12-31T12:00:00Z"/i)
  const deleted = render(Card, { review: { ...review, reviewer: null }, showReviewer: true })
  assert.match(deleted, /حساب محذوف/)
  assert.doesNotMatch(deleted, /reviewer\.png/)
})

test('specialist cards stay anonymous even if reviewer data is unexpectedly present', () => {
  const html = render(Card, { review, showReviewer: false })
  assert.doesNotMatch(html, /Example member|reviewer\.png|حساب محذوف/)
  assert.match(html, /Example public comment/)
})

test('review form supports new and edit modes with optional comments', () => {
  const create = render(Form, { onSubmit: () => {}, onCancel: () => {} })
  assert.match(create, /نشر التقييم/)
  assert.match(create, /التعليق \(اختياري\)/)
  assert.equal((create.match(/type="radio"/g) || []).length, 5)
  const edit = render(Form, { review, onSubmit: () => {}, onCancel: () => {} })
  assert.match(edit, /حفظ التعديل/)
  assert.match(edit, /Example public comment/)
  const selected = edit.match(/<input[^>]*>/g).find((input) => input.includes('checked=""'))
  assert.match(selected, /value="4"/)
})

test('review list renders its heading and initial loading state without calling the API during SSR', () => {
  const html = render(List, { endpoint: '/groups/1/reviews', title: 'تقييمات المجموعة', showReviewer: true })
  assert.match(html, /تقييمات المجموعة/)
  assert.match(html, /جارٍ تحميل التقييمات/)
  assert.match(html, /role="status"/)
})

test('review numbers use Arabic-Indic digits for ratings, counts and pagination values', () => {
  assert.equal(formatReviewRating(4.5), '٤٫٥ / ٥')
  assert.equal(formatReviewNumber(12), '١٢')
  assert.equal(formatReviewNumber(1000), '١٬٠٠٠')

  const card = render(Card, { review, showReviewer: true })
  assert.match(card, /٤ \/ ٥/)
  const form = render(Form, { onSubmit: () => {}, onCancel: () => {} })
  assert.match(form, /٠ \/ ١٬٠٠٠/)
  const stars = render(Stars, { value: 3.5 })
  assert.match(stars, /التقييم ٣٫٥ من ٥ نجوم/)
})

test('booking review action depends exclusively on backend eligibility state', () => {
  const enabled = render(BookingActions, {
    booking: { id: 1, status: 'Confirmed', reviewEligibility: { canReview: true, hasReviewed: false } },
  })
  assert.match(enabled, /أضف تقييمك/)

  const denied = render(BookingActions, {
    booking: { id: 2, status: 'Completed', reviewEligibility: { canReview: false, hasReviewed: false } },
  })
  assert.equal(denied, '')
  assert.equal(render(BookingActions, { booking: { id: 3, status: 'Completed' } }), '')
})

test('reviewed booking shows only own-review edit and delete actions including hidden reviews', () => {
  const booking = { id: 1, reviewEligibility: { canReview: false, hasReviewed: true } }
  const html = render(BookingActions, { booking, ownReview: { ...review, isHidden: true } })
  assert.match(html, /تعديل التقييم/)
  assert.match(html, /حذف التقييم/)
  assert.match(html, /مخفي من الإدارة/)
  assert.doesNotMatch(html, /أضف تقييمك|Example member/)
  assert.match(render(BookingActions, { booking, reviewsLoading: true }), /جارٍ تحميل تقييمك/)
  assert.match(render(BookingActions, { booking, reviewsError: true }), /إعادة المحاولة/)
})


test('review pagination uses Arabic-Indic numbers and disables boundary navigation', () => {
  const html = render(Pagination, { page: 1, lastPage: 3, onPageChange: () => {} })
  assert.match(html, /صفحة ١ من ٣/)
  assert.match(html, /disabled=""[^>]*>السابق/)
  assert.doesNotMatch(html, /disabled=""[^>]*>التالي/)
  assert.equal(render(Pagination, { page: 1, lastPage: 1, onPageChange: () => {} }), '')
})

test('admin review cards display target, status, stars and appropriate moderation action', () => {
  const base = { ...review, reviewable_type: 'specialist', isHidden: false }
  const visible = render(AdminCard, { review: base, onModerate: () => {} })
  assert.match(visible, /أخصائي/)
  assert.match(visible, /ظاهر/)
  assert.match(visible, /إخفاء التقييم/)
  assert.match(visible, /Example public comment/)
  assert.match(visible, /٤ \/ ٥/)
  assert.doesNotMatch(visible, /Example member|reviewer\.png|استعادة ظهور التقييم/)
  const hidden = render(AdminCard, { review: { ...base, reviewable_type: 'group', isHidden: true, moderationReason: 'Example reason' }, onModerate: () => {} })
  assert.match(hidden, /مجموعة/)
  assert.match(hidden, /مخفي/)
  assert.match(hidden, /Example reason/)
  assert.match(hidden, /استعادة ظهور التقييم/)
  assert.doesNotMatch(hidden, /إخفاء التقييم/)
})

test('author-deleted reviews cannot be restored or hidden through admin controls', () => {
  const html = render(AdminCard, { review: { ...review, reviewable_type: 'group', isHidden: true, deleted_at: '2026-12-31T13:00:00Z' }, onModerate: () => {} })
  assert.match(html, /محذوف من صاحبه/)
  assert.doesNotMatch(html, /<button|استعادة ظهور التقييم|إخفاء التقييم/)
})

test('report dialog has RTL, predefined categories and an optional description', () => {
  const html = render(ReportDialog, { targetType: 'review', targetId: 42, targetLabel: 'التقييم', onClose: () => {} })
  assert.match(html, /<dialog[^>]*dir="rtl"[^>]*lang="ar"/)
  assert.match(html, /الإبلاغ عن التقييم/)
  assert.match(html, /<select[^>]*required/)
  for (const category of ['harassment', 'inappropriate_content', 'privacy', 'safety', 'misleading_information', 'spam', 'other']) {
    assert.ok(html.includes('value="' + category + '"'))
  }
  assert.match(html, /الوصف \(اختياري\)/)
  assert.doesNotMatch(html, /<textarea[^>]*required/)
  assert.match(html, /٠ \/ ١٬٠٠٠/)
})

test('report buttons are opt-in and never rendered for author management or admin cards', () => {
  const action = createElement(ReportButton, { targetType: 'review', targetId: review.id, targetLabel: 'التقييم' })
  assert.match(render(Card, { review, reportAction: action }), /الإبلاغ عن التقييم/)
  assert.doesNotMatch(render(Card, { review }), /الإبلاغ عن التقييم/)
  assert.doesNotMatch(render(AdminCard, { review: { ...review, reviewable_type: 'group' }, onModerate: () => {} }), /الإبلاغ عن التقييم/)
})

test('public review actions exclude known own reviews and remain anonymous', () => {
  const state = { auth: { initialized: true, isAuthenticated: true, user: { id: 7, status: 'Active' } } }
  const renderCards = (auth, ownership) => {
    const store = configureStore({ reducer: () => ({ auth }) })
    return renderToStaticMarkup(createElement(Provider, { store }, createElement(ReportableCards, {
      reviews: [review, { ...review, id: 99, comment: 'Another comment' }],
      showReviewer: false,
      ownership,
    })))
  }
  const html = renderCards(state.auth, { ready: true, ownIds: [review.id] })
  assert.equal((html.match(/الإبلاغ عن التقييم/g) || []).length, 1)
  assert.doesNotMatch(html, /Example member|reviewer\.png/)
  assert.doesNotMatch(renderCards(state.auth, { ready: false, ownIds: [] }), /الإبلاغ عن التقييم/)
  assert.doesNotMatch(renderCards({ ...state.auth, user: { id: 7, status: 'Blocked' } }, { ready: true, ownIds: [] }), /الإبلاغ عن التقييم/)
  assert.doesNotMatch(renderCards({ initialized: true, isAuthenticated: false, user: null }, { ready: true, ownIds: [] }), /الإبلاغ عن التقييم/)
})

test('admin review report shows review evidence and moderation state without specialist identity', () => {
  const html = render(AdminReportDetails, {
    report: { id: 1, status: 'Open', targetType: 'review', target_details: { ...review, reviewable_type: 'specialist', status: 'hidden', isHidden: true, moderatedAt: '2026-12-31T14:00:00Z' } },
    onChangeStatus: () => {},
  })
  assert.match(html, /تفاصيل التقييم المبلّغ عنه/)
  assert.match(html, /أخصائي/)
  assert.match(html, /مخفي من الإدارة/)
  assert.match(html, /آخر إجراء إشرافي/)
  assert.match(html, /Example public comment/)
  assert.match(html, /٤ \/ ٥/)
  assert.match(html, /<time datetime="2026-12-31T12:00:00Z"/i)
  assert.doesNotMatch(html, /Example member|reviewer\.png|الإبلاغ عن التقييم/)
})

test('admin report closure form displays saved note, preserves statuses and supports missing review', () => {
  const html = render(AdminReportDetails, {
    report: { id: 1, status: 'Resolved', targetType: 'review', target_details: { name: 'Unavailable', status: null }, resolutionNote: 'Saved investigation note', resolvedAt: '2026-12-31T14:00:00Z' },
    onChangeStatus: () => {},
  })
  assert.match(html, /التقييم غير متاح/)
  assert.match(html, /ملاحظات المعالجة \(اختياري\)/)
  assert.match(html, /<textarea[^>]*>Saved investigation note<\/textarea>/)
  assert.match(html, /تاريخ المعالجة/)
  assert.match(html, /إعادة الفتح/)
  assert.match(html, /تمت المعالجة/)
  assert.match(html, /رفض البلاغ/)
  assert.match(html, /لا يخفي التقييم/)
})
