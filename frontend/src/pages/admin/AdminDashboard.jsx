import { useCallback, useEffect, useState } from 'react'
import api from '../../services/axios.js'
import AdminLayout from '../../components/admin/AdminLayout.jsx'

const statLabels = { total_users: 'إجمالي المستخدمين', active_specialists: 'المختصون النشطون', pending_specialists: 'طلبات المختصين', pending_facilitators: 'طلبات الميسّرين', open_reports: 'البلاغات المفتوحة', total_groups: 'المجموعات', total_events: 'الفعاليات' }
const roleLabels = { member: 'أعضاء', specialist: 'مختصون', facilitator: 'ميسّرون', admin: 'مسؤولون' }
const eventLabels = { Draft: 'مسودة', Published: 'منشورة', Canceled: 'ملغاة' }

function ChartList({ title, entries, labels }) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0)
  return <section className="rounded-xl border border-wanas-line bg-white p-5"><h2 className="font-bold text-wanas-plum">{title}</h2>{entries.length === 0 ? <p className="mt-4 text-sm text-wanas-muted">لا توجد بيانات للعرض.</p> : <div className="mt-4 space-y-4">{entries.map((entry) => <div key={entry.role || entry.status}><div className="mb-1 flex justify-between gap-3 text-sm"><span>{labels[entry.role || entry.status] || entry.role || entry.status}</span><strong>{entry.count}</strong></div><progress className="h-2 w-full accent-wanas-coral" max={total || 1} value={entry.count} aria-label={`${labels[entry.role || entry.status] || entry.role || entry.status}: ${entry.count}`} /></div>)}</div>}</section>
}

function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const response = await api.get('/admin/stats'); setData(response.data?.data || null) }
    catch (requestError) { setError(requestError.response?.data?.message || 'تعذر تحميل إحصاءات لوحة الإدارة.') }
    finally { setLoading(false) }
  }, [])
  // Fetch the dashboard when this page opens.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  return <AdminLayout><div className="mx-auto max-w-7xl"><header className="mb-6"><p className="text-sm font-bold text-wanas-coral">نظرة عامة</p><h1 className="mt-1 text-2xl font-extrabold text-wanas-plum">لوحة الإدارة</h1></header>
    {loading && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل الإحصاءات…</p>}
    {!loading && error && <p className="rounded-xl border border-red-200 bg-white p-5 text-red-700" role="alert">{error}<button className="ms-3 font-bold underline" onClick={load}>إعادة المحاولة</button></p>}
    {!loading && !error && data && <><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(statLabels).map(([key, label]) => <article key={key} className="rounded-xl border border-wanas-line bg-white p-4"><p className="text-sm text-wanas-muted">{label}</p><p className="mt-2 text-3xl font-extrabold text-wanas-plum">{data.stats?.[key] ?? '—'}</p></article>)}</section><section className="mt-5 grid gap-4 lg:grid-cols-2"><ChartList title="المستخدمون حسب الدور" entries={data.charts?.users_by_role || []} labels={roleLabels} /><ChartList title="الفعاليات حسب الحالة" entries={data.charts?.events_by_status || []} labels={eventLabels} /></section></>}
    {!loading && !error && !data && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted">لا توجد بيانات للعرض.</p>}
  </div></AdminLayout>
}
export default AdminDashboard
