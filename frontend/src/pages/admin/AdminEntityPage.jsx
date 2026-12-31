import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../../services/axios.js'
import AdminLayout from '../../components/admin/AdminLayout.jsx'
import AdminReportDetails from '../../components/admin/AdminReportDetails.jsx'

const configs = {
  users: { title: 'إدارة المستخدمين', endpoint: '/admin/users', searchHint: 'الاسم أو البريد أو الهاتف', fields: ['id', 'name', 'email', 'phoneNumber', 'role', 'status'], filters: [['role', 'نوع الحساب', [['member', 'عضو'], ['specialist', 'مختص'], ['facilitator', 'ميسّر']]], ['status', 'حالة الحساب', [['Active', 'نشط'], ['Pending', 'قيد المراجعة'], ['Blocked', 'محظور'], ['Rejected', 'مرفوض']]]], deleted: true, detail: '/admin/users/', actions: 'users' },
  groups: { title: 'إدارة المجموعات', endpoint: '/admin/groups', searchHint: 'العنوان أو الموضوع أو اسم المالك', fields: ['id', 'title', 'topic', 'status', 'owner.name'], filters: [['status', 'الحالة', [['Active', 'نشط'], ['Archived', 'مؤرشف']]]], deleted: true, detail: '/admin/groups/', actions: 'groups' },
  events: { title: 'إدارة الفعاليات', endpoint: '/admin/events', searchHint: 'العنوان أو المضيف أو المجموعة', fields: ['id', 'title', 'status', 'locationType', 'host.name', 'group.title'], filters: [['status', 'حالة الفعالية', [['Draft', 'مسودة'], ['Published', 'منشورة'], ['Canceled', 'ملغاة']]], ['locationType', 'نوع المكان', [['online', 'عبر الإنترنت'], ['indoor', 'داخلي'], ['outdoor', 'خارجي']]]], deleted: true, detail: '/admin/events/', actions: 'events' },
  payments: { title: 'المدفوعات', endpoint: '/admin/payments', searchHint: 'رقم الدفعة أو اسم العضو أو المختص', fields: ['id', 'amount', 'status', 'booking.user.name', 'booking.specialist.user.name'], filters: [['status', 'الحالة', [['pending', 'قيد الانتظار'], ['succeeded', 'ناجحة'], ['failed', 'فاشلة'], ['refunded', 'مستردة']]]], detail: '/admin/payments/', actions: 'readonly' },
  reports: { title: 'إدارة البلاغات', endpoint: '/admin/reports', searchHint: 'الوصف أو الفئة أو اسم المبلّغ', fields: ['id', 'category', 'status', 'targetType', 'reporter.name', 'target_details.name'], filters: [['status', 'الحالة', [['Open', 'مفتوح'], ['Resolved', 'تمت المعالجة'], ['Dismissed', 'مرفوض']]], ['target_type', 'نوع العنصر', [['user', 'مستخدم'], ['event', 'فعالية'], ['group', 'مجموعة'], ['review', 'تقييم']]]], detail: '/admin/reports/', actions: 'reports' },
}

const labels = { id: 'الرقم', name: 'الاسم', title: 'العنوان', email: 'البريد الإلكتروني', phoneNumber: 'الهاتف', role: 'نوع الحساب', status: 'الحالة', topic: 'الموضوع', owner: 'المالك', locationType: 'نوع المكان', host: 'المضيف', group: 'المجموعة', amount: 'المبلغ', category: 'الفئة', targetType: 'نوع العنصر', reporter: 'المبلّغ', target_details: 'العنصر المبلّغ عنه', booking: 'الحجز' }
const reportTargetNames = { user: 'مستخدم', event: 'فعالية', group: 'مجموعة', review: 'تقييم' }
const reportLabels = { reporterId: 'رقم المبلّغ', targetId: 'رقم العنصر', description: 'وصف البلاغ', resolvedBy: 'رقم المسؤول عن المعالجة' }
const roleNames = { member: 'عضو', specialist: 'مختص', facilitator: 'ميسّر', admin: 'مسؤول' }
const statusNames = { Active: 'نشط', Archived: 'مؤرشف', Draft: 'مسودة', Published: 'منشورة', Canceled: 'ملغاة', pending: 'قيد الانتظار', succeeded: 'ناجحة', failed: 'فاشلة', refunded: 'مستردة', Open: 'مفتوح', Resolved: 'تمت المعالجة', Dismissed: 'مرفوض', online: 'عبر الإنترنت', indoor: 'داخلي', outdoor: 'خارجي' }

function valueAt(item, path) {
  return path.split('.').reduce((value, key) => value?.[key], item)
}

function display(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return value.name || value.title || 'تفاصيل متاحة'
  return roleNames[value] || statusNames[value] || String(value)
}

function AdminEntityPage({ kind }) {
  const config = configs[kind]
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(null)
  const [filters, setFilters] = useState({ search: '', page: 1, per_page: 10 })
  const [deleted, setDeleted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState(null)
  const [notice, setNotice] = useState('')
  const [reportActionBusy, setReportActionBusy] = useState(false)
  const [reportFeedback, setReportFeedback] = useState(null)
  const reportActionLock = useRef(false)

  const loadItems = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { ...filters, ...(config.deleted && deleted ? { deleted: 1 } : {}) }
      Object.keys(params).forEach((key) => { if (params[key] === '') delete params[key] })
      const response = await api.get(config.endpoint, { params })
      const page = response.data?.data
      setItems(Array.isArray(page?.data) ? page.data : [])
      setPagination(page)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'تعذر تحميل البيانات.')
    } finally {
      setLoading(false)
    }
  }, [config, deleted, filters])

  // Refresh the table when its filters or deleted view change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadItems() }, [loadItems])

  function setFilter(name, value) {
    setFilters((current) => ({
      ...current,
      [name]: value,
      page: name === 'page' ? value : 1,
    }))
  }

  async function showDetails(item) {
    if (kind === 'reports') {
      if (reportActionLock.current) return
      setReportFeedback(null)
    }
    try {
      const response = await api.get(`${config.detail}${item.id}`)
      setDetail(response.data?.data || item)
    } catch (requestError) {
      if (kind === 'users' && deleted && requestError.response?.status === 404) {
        setDetail({ ...item, _detailUnavailable: true })
      } else {
        setError(requestError.response?.data?.message || 'تعذر تحميل التفاصيل.')
      }
    }
  }

  async function runReportAction(item, action, resolutionNote) {
    if (reportActionLock.current) return
    let note = resolutionNote
    if (action !== 'Open' && note === undefined) {
      note = window.prompt('ملاحظات المعالجة (اختياري):', item.resolutionNote || '')
      if (note === null) return
    }
    if (action !== 'Open' && Array.from(note || '').length > 1000) {
      const message = 'يجب ألا تتجاوز ملاحظات المعالجة ١٬٠٠٠ حرف.'
      setNotice(message)
      setReportFeedback({ message, error: true })
      return
    }
    if (!window.confirm('هل تريد تأكيد تغيير حالة البلاغ؟')) return

    reportActionLock.current = true
    setReportActionBusy(true)
    setReportFeedback(null)
    setNotice('')
    const inform = (message, error = false) => {
      setNotice(message)
      setReportFeedback({ message, error })
    }
    try {
      const payload = { status: action, ...(action !== 'Open' ? { resolutionNote: note?.trim() || null } : {}) }
      const response = await api.patch(`/admin/reports/${item.id}/status`, payload)
      inform('تم تحديث حالة البلاغ بنجاح.')

      if (detail?.id === item.id) {
        // Keep the returned note even if refreshing target details fails.
        setDetail((current) => current?.id === item.id
          ? { ...current, ...response.data?.data, target_details: current.target_details }
          : current)
        try {
          const refreshed = await api.get(`${config.detail}${item.id}`)
          setDetail((current) => current?.id === item.id ? (refreshed.data?.data || current) : current)
        } catch {
          inform('تم تحديث الحالة، لكن تعذر تحديث تفاصيل البلاغ.', true)
        }
      }

      await loadItems()
    } catch (requestError) {
      const message = requestError.response?.status === 409
        ? 'يوجد بلاغ مفتوح آخر لهذا المبلّغ والعنصر.'
        : requestError.response?.status === 422
          ? 'تعذر قبول حالة البلاغ أو ملاحظات المعالجة.'
          : 'تعذر تحديث حالة البلاغ. حاول مرة أخرى.'
      inform(message, true)
    } finally {
      reportActionLock.current = false
      setReportActionBusy(false)
    }
  }

  async function runAction(item, action, resolutionNote) {
    if (kind === 'reports') return runReportAction(item, action, resolutionNote)
    let body
    const requiresReason = action === 'block' || (action === 'delete' && kind !== 'users')
    if (requiresReason) {
      const reason = window.prompt(action === 'block' ? 'اكتب سبب الحظر (5 أحرف على الأقل):' : 'اكتب سبب الحذف (5 أحرف على الأقل):')
      if (reason === null) return
      if (reason.trim().length < 5) { setNotice('السبب مطلوب ويجب ألا يقل عن 5 أحرف.'); return }
      if (!window.confirm('هل تريد تأكيد هذا الإجراء؟')) return
      body = action === 'block' ? { blockReason: reason.trim() } : { deletionReason: reason.trim() }
    } else if (!window.confirm('هل تريد تأكيد هذا الإجراء؟')) return

    const urls = {
      users: { block: `/admin/users/${item.id}/block`, unblock: `/admin/users/${item.id}/unblock`, delete: `/admin/users/${item.id}`, restore: `/admin/users/${item.id}/restore` },
      groups: { archive: `/admin/groups/${item.id}/archive`, activate: `/admin/groups/${item.id}/activate`, delete: `/admin/groups/${item.id}`, restore: `/admin/groups/${item.id}/restore` },
      events: { delete: `/admin/events/${item.id}`, restore: `/admin/events/${item.id}/restore` },
    }
    try {
      if (action === 'delete') await api.delete(urls[kind][action], { data: body })
      else await api.patch(urls[kind][action], body || {})
      setNotice('تم تنفيذ الإجراء بنجاح.')
      if (kind !== 'reports') setDetail(null)
      loadItems()
    } catch (requestError) {
      setNotice(requestError.response?.data?.message || 'تعذر تنفيذ الإجراء.')
    }
  }

  function actionsFor(item) {
    if (config.actions === 'readonly') return <span className="text-xs text-wanas-muted">عرض فقط</span>
    if (kind === 'users') {
      if (deleted) return <button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, 'restore')}>استعادة</button>
      return <div className="flex flex-wrap gap-3">
        {item.status === 'Active' && <button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, 'block')}>حظر</button>}
        {item.status === 'Blocked' && <button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, 'unblock')}>فك الحظر</button>}
        <button className="text-sm font-bold text-red-700 underline" onClick={() => runAction(item, 'delete')}>حذف</button>
      </div>
    }
    if (kind === 'groups') {
      if (deleted) return <button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, 'restore')}>استعادة</button>
      return <div className="flex gap-3"><button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, item.status === 'Archived' ? 'activate' : 'archive')}>{item.status === 'Archived' ? 'إعادة تفعيل' : 'أرشفة'}</button><button className="text-sm font-bold text-red-700 underline" onClick={() => runAction(item, 'delete')}>حذف</button></div>
    }
    if (kind === 'events') return deleted ? <button className="text-sm font-bold text-wanas-plum underline" onClick={() => runAction(item, 'restore')}>استعادة</button> : <button className="text-sm font-bold text-red-700 underline" onClick={() => runAction(item, 'delete')}>حذف</button>
    if (kind === 'reports') return <select aria-label="تحديث الحالة" className="rounded border border-wanas-line p-1 text-xs disabled:opacity-50" disabled={reportActionBusy} value={item.status} onChange={(event) => runAction(item, event.target.value)}>{[['Open', 'مفتوح'], ['Resolved', 'تمت المعالجة'], ['Dismissed', 'مرفوض']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    return null
  }

  return <AdminLayout>
    <div className="mx-auto max-w-7xl">
      <header className="mb-6"><p className="text-sm font-bold text-wanas-coral">إدارة وَنَس</p><h1 className="mt-1 text-2xl font-extrabold text-wanas-plum">{config.title}</h1></header>
      {notice && <p className="mb-4 rounded-lg bg-[#f4eef3] p-3 text-sm text-wanas-plum" role="status">{notice}<button className="ms-3 font-bold underline" onClick={() => setNotice('')}>إغلاق</button></p>}
      <section className="mb-4 flex flex-col gap-3 rounded-xl border border-wanas-line bg-white p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="min-w-56 flex-1 text-xs font-bold text-wanas-plum">بحث
          <input className="mt-1 min-h-10 w-full rounded border border-wanas-lavender px-3 text-sm" placeholder={config.searchHint} value={filters.search} onChange={(event) => setFilter('search', event.target.value)} />
        </label>
        {config.filters.map(([name, label, options]) => <label key={name} className="min-w-36 text-xs font-bold text-wanas-plum">{label}<select className="mt-1 min-h-10 w-full rounded border border-wanas-lavender bg-white px-2 text-sm" value={filters[name] || ''} onChange={(event) => setFilter(name, event.target.value)}><option value="">الكل</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>)}
        {config.deleted && <button className={`min-h-10 rounded border px-3 text-sm font-bold ${deleted ? 'border-wanas-plum bg-[#f4eef3] text-wanas-plum' : 'border-wanas-lavender text-wanas-plum'}`} onClick={() => { setDeleted(!deleted); setFilters((current) => ({ ...current, page: 1 })) }}>{deleted ? 'عرض النشط' : 'عرض المحذوف'}</button>}
      </section>
      {loading && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل البيانات…</p>}
      {!loading && error && <div className="rounded-xl border border-red-200 bg-white p-5 text-red-800" role="alert">{error}<button className="ms-3 font-bold underline" onClick={loadItems}>إعادة المحاولة</button></div>}
      {!loading && !error && items.length === 0 && <p className="rounded-xl border border-wanas-line bg-white p-8 text-center text-wanas-muted">لا توجد نتائج مطابقة.</p>}
      {!loading && !error && items.length > 0 && <div className="overflow-x-auto rounded-xl border border-wanas-line bg-white"><table className="w-full min-w-[760px] border-collapse text-right text-sm"><thead className="bg-[#f4eef3] text-wanas-plum"><tr>{config.fields.map((field) => <th key={field} className="px-3 py-3 font-bold">{labels[field.split('.')[0]] || field}</th>)}<th className="px-3 py-3">التفاصيل والإجراء</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-t border-wanas-line odd:bg-white even:bg-wanas-cream hover:bg-[#f4eef3]">{config.fields.map((field) => <td key={field} className="max-w-52 px-3 py-3">{kind === 'reports' && field === 'targetType' ? (reportTargetNames[item.targetType] || display(item.targetType)) : display(valueAt(item, field))}</td>)}<td className="px-3 py-3"><div className="flex items-center gap-4"><button className="text-sm font-bold text-wanas-plum underline" disabled={kind === 'reports' && reportActionBusy} onClick={() => showDetails(item)}>التفاصيل</button>{actionsFor(item)}</div></td></tr>)}</tbody></table></div>}
      {!loading && pagination && pagination.last_page > 1 && <div className="mt-4 flex items-center justify-between rounded-xl bg-white p-3 text-sm"><span className="text-wanas-muted">صفحة {pagination.current_page} من {pagination.last_page} · {pagination.total} نتيجة</span><div className="flex gap-2"><button disabled={pagination.current_page <= 1} className="rounded border border-wanas-line px-3 py-2 disabled:opacity-40" onClick={() => setFilter('page', pagination.current_page - 1)}>السابق</button><button disabled={pagination.current_page >= pagination.last_page} className="rounded border border-wanas-line px-3 py-2 disabled:opacity-40" onClick={() => setFilter('page', pagination.current_page + 1)}>التالي</button></div></div>}
      {detail && <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !(kind === 'reports' && reportActionBusy)) setDetail(null) }}><section className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-xl bg-white p-5" role="dialog" aria-modal="true" aria-label="تفاصيل السجل"><div className="flex items-center justify-between"><h2 className="text-xl font-bold text-wanas-plum">التفاصيل · {display(detail.title || detail.name || `#${detail.id}`)}</h2><button className="rounded border border-wanas-line px-3 py-2" disabled={kind === 'reports' && reportActionBusy} onClick={() => setDetail(null)}>إغلاق</button></div>{detail._detailUnavailable ? <p className="mt-5 text-wanas-muted">تفاصيل المستخدم المحذوف غير متاحة من الواجهة البرمجية. يمكنك استعادته من القائمة.</p> : <dl className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(detail).filter(([key, value]) => !['id', 'created_at', 'updated_at', '_detailUnavailable'].includes(key) && !(kind === 'reports' && ['resolvedAt', 'resolutionNote'].includes(key)) && !(kind === 'payments' && (key.toLowerCase().includes('stripe') || ['phoneNumber', 'email'].includes(key))) && (typeof value !== 'object' || value === null || Array.isArray(value) || Object.hasOwn(value, 'name') || Object.hasOwn(value, 'title'))).map(([key, value]) => <div key={key} className="rounded-lg bg-wanas-cream p-3"><dt className="text-xs text-wanas-muted">{(kind === 'reports' ? reportLabels[key] : null) || labels[key] || key}</dt><dd className="mt-1 break-words font-semibold">{kind === 'reports' && key === 'targetType' ? (reportTargetNames[value] || display(value)) : Array.isArray(value) ? `${value.length} عناصر` : display(value)}</dd></div>)}</dl>}
        {kind === 'payments' && detail.booking && <section className="mt-5 rounded-lg bg-wanas-cream p-4"><h3 className="font-bold text-wanas-plum">معلومات الحجز</h3><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-wanas-muted">رقم الحجز</dt><dd className="mt-1 font-semibold">{detail.booking.id}</dd></div><div><dt className="text-xs text-wanas-muted">العضو</dt><dd className="mt-1 font-semibold">{detail.booking.user?.name || '—'}</dd></div><div><dt className="text-xs text-wanas-muted">المختص</dt><dd className="mt-1 font-semibold">{detail.booking.specialist?.user?.name || '—'}</dd></div><div><dt className="text-xs text-wanas-muted">التخصص</dt><dd className="mt-1 font-semibold">{detail.booking.specialist?.specialty || '—'}</dd></div><div><dt className="text-xs text-wanas-muted">بداية الموعد</dt><dd className="mt-1 font-semibold">{detail.booking.slot?.startTime || detail.booking.startsAt || '—'}</dd></div><div><dt className="text-xs text-wanas-muted">نهاية الموعد</dt><dd className="mt-1 font-semibold">{detail.booking.slot?.endTime || detail.booking.endsAt || '—'}</dd></div></dl></section>}
        {kind === 'events' && detail.attendees && <section className="mt-5"><h3 className="font-bold text-wanas-plum">الحضور ({detail.attendees_count ?? detail.attendees.length})</h3>{detail.attendees.length ? <ul className="mt-2 divide-y divide-wanas-line">{detail.attendees.map((attendee) => <li key={attendee.id} className="py-2 text-sm">{attendee.name} <span className="text-wanas-muted">{attendee.email}</span></li>)}</ul> : <p className="mt-2 text-sm text-wanas-muted">لا يوجد حضور مسجل.</p>}</section>}
        {kind === 'reports' && <AdminReportDetails key={JSON.stringify([detail.id, detail.status, detail.resolutionNote])} report={detail} busy={reportActionBusy} feedback={reportFeedback} onChangeStatus={(status, note) => runAction(detail, status, note)} />}
      </section></div>}
    </div>
  </AdminLayout>
}

export default AdminEntityPage
