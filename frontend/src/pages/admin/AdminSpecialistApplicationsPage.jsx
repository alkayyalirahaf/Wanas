import { useCallback, useEffect, useState } from 'react'
import api from '../../services/axios.js'
import AdminLayout from '../../components/admin/AdminLayout.jsx'

function formatApplicationDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('ar-JO', {
    timeZone: 'Asia/Amman',
    dateStyle: 'medium',
  }).format(date)
}

function AdminSpecialistApplicationsPage() {
  const [applications, setApplications] = useState([])
  const [specialties, setSpecialties] = useState([])
  const [filters, setFilters] = useState({ search: '', specialty: '', document_status: '', page: 1, per_page: 10 })
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [documentPreview, setDocumentPreview] = useState(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await api.get('/admin/specialist-verifications', { params: filters })
      setApplications(response.data?.data?.data || [])
      setPagination(response.data?.data || null)
      setSpecialties(response.data?.specialties || [])
    } catch (requestError) { setError(requestError.response?.data?.message || 'تعذر تحميل الطلبات.') }
    finally { setLoading(false) }
  }, [filters])
  // Fetch applications when their filters change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])

  useEffect(() => () => {
    if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url)
  }, [documentPreview])

  function change(name, value) {
    setFilters((current) => ({
      ...current,
      [name]: value,
      page: name === 'page' ? value : 1,
    }))
  }

  async function viewDocument(verificationDocument) {
    setMessage('')
    setDocumentPreview(null)
    try {
      const response = await api.get(`/admin/verification-documents/${verificationDocument.id}`, { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      setDocumentPreview({
        url,
        fileName: verificationDocument.documentType || 'verification-document',
      })
      setMessage('المستند جاهز. اختر المعاينة أو التنزيل.')
    } catch (requestError) { setMessage(requestError.response?.data?.message || 'تعذر فتح المستند.') }
  }

  async function decide(application, decision) {
    let body = {}
    if (decision === 'reject') {
      const reason = window.prompt('اكتب سبب الرفض (5 أحرف على الأقل):')
      if (reason === null) return
      if (reason.trim().length < 5) { setMessage('سبب الرفض مطلوب ويجب ألا يقل عن 5 أحرف.'); return }
      body = { reason: reason.trim() }
    }
    if (!window.confirm(decision === 'approve' ? 'هل تريد اعتماد طلب المختص؟' : 'هل تريد رفض الطلب؟')) return
    try {
      const response = await api.patch(`/admin/specialist-verifications/${application.id}/${decision}`, body)
      setMessage(response.data?.message || 'تم تحديث الطلب.')
      load()
    } catch (requestError) { setMessage(requestError.response?.data?.message || 'تعذر تحديث الطلب.') }
  }

  return <AdminLayout><div className="mx-auto max-w-7xl"><header className="mb-6"><p className="text-sm font-bold text-wanas-coral">إدارة وَنَس</p><h1 className="mt-1 text-2xl font-extrabold text-wanas-plum">طلبات المختصين</h1></header>
    {message && <p className="mb-4 rounded-lg bg-[#f4eef3] p-3 text-sm" role="status">{message}{documentPreview && <span className="ms-3 inline-flex gap-3"><a className="font-bold underline" href={documentPreview.url} target="_blank" rel="noopener noreferrer">معاينة المستند</a><a className="font-bold underline" href={documentPreview.url} download={documentPreview.fileName}>تنزيل نسخة</a></span>}<button className="ms-3 underline" onClick={() => { setMessage(''); setDocumentPreview(null) }}>إغلاق</button></p>}
    <section className="mb-4 grid gap-3 rounded-xl border border-wanas-line bg-white p-4 sm:grid-cols-3"><label className="text-xs font-bold text-wanas-plum">البحث<input className="mt-1 min-h-10 w-full rounded border border-wanas-lavender px-3 text-sm" placeholder="الاسم أو البريد أو الهاتف أو التخصص" value={filters.search} onChange={(e) => change('search', e.target.value)} /></label><label className="text-xs font-bold text-wanas-plum">التخصص<select className="mt-1 min-h-10 w-full rounded border border-wanas-lavender bg-white px-2 text-sm" value={filters.specialty} onChange={(e) => change('specialty', e.target.value)}><option value="">كل التخصصات</option>{specialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}</select></label><label className="text-xs font-bold text-wanas-plum">حالة المستند<select className="mt-1 min-h-10 w-full rounded border border-wanas-lavender bg-white px-2 text-sm" value={filters.document_status} onChange={(e) => change('document_status', e.target.value)}><option value="">كل الحالات</option><option value="pending">قيد المراجعة</option><option value="approved">معتمد</option><option value="rejected">مرفوض</option></select></label></section>
    {loading && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted" role="status">جارٍ تحميل الطلبات…</p>}
    {!loading && error && <p className="rounded-xl bg-white p-5 text-red-700" role="alert">{error}<button className="ms-3 underline" onClick={load}>إعادة المحاولة</button></p>}
    {!loading && !error && applications.length === 0 && <p className="rounded-xl bg-white p-8 text-center text-wanas-muted">لا توجد طلبات مطابقة.</p>}
    {!loading && !error && applications.length > 0 && (
      <div className="overflow-x-auto rounded-xl border border-wanas-line bg-white">
        <table className="w-full min-w-[1150px] border-collapse text-right text-sm">
          <thead className="bg-[#f4eef3] text-wanas-plum">
            <tr>
              <th className="px-3 py-3 font-bold">اسم مقدم الطلب</th>
              <th className="px-3 py-3 font-bold">البريد الإلكتروني</th>
              <th className="px-3 py-3 font-bold">الهاتف</th>
              <th className="px-3 py-3 font-bold">التخصص والمعلومات المهنية</th>
              <th className="px-3 py-3 font-bold">تاريخ الطلب</th>
              <th className="px-3 py-3 font-bold">الحالة</th>
              <th className="px-3 py-3 font-bold">المستندات</th>
              <th className="px-3 py-3 font-bold">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((application) => (
              <tr key={application.id} className="border-t border-wanas-line odd:bg-white even:bg-wanas-cream hover:bg-[#f4eef3]">
                <td className="px-3 py-3 align-top font-bold text-wanas-plum">{application.user?.name || 'اسم غير متاح'}</td>
                <td className="max-w-56 break-all px-3 py-3 align-top text-xs">{application.user?.email || '—'}</td>
                <td className="whitespace-nowrap px-3 py-3 align-top text-xs">{application.user?.phoneNumber || '—'}</td>
                <td className="max-w-80 px-3 py-3 align-top">
                  <p className="font-semibold">{application.specialty || '—'}</p>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-wanas-muted">{application.bio || '—'}</p>
                  <p className="mt-1 text-xs text-wanas-muted">السعر: {application.price ?? '—'}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-3 align-top">{formatApplicationDate(application.created_at)}</td>
                <td className="px-3 py-3 align-top">
                  <span className="inline-flex rounded-full bg-[#f4eef3] px-2.5 py-1 text-xs font-bold text-wanas-plum">
                    {application.status === 'pending' ? 'قيد المراجعة' : application.status || '—'}
                  </span>
                </td>
                <td className="px-3 py-3 align-top">
                  {application.user?.verification_documents?.length ? (
                    <div className="flex min-w-44 flex-col items-start gap-2">
                      {application.user.verification_documents.map((doc) => (
                        <button key={doc.id} className="rounded border border-wanas-lavender px-2.5 py-1.5 text-xs font-bold text-wanas-plum hover:border-wanas-coral" onClick={() => viewDocument(doc)}>
                          {doc.documentType} · {doc.status} · عرض
                        </button>
                      ))}
                    </div>
                  ) : <span className="text-xs text-wanas-muted">لا توجد مستندات</span>}
                </td>
                <td className="px-3 py-3 align-top">
                  <div className="flex flex-col items-start gap-2">
                    <button className="min-h-9 rounded bg-wanas-plum px-3 text-xs font-bold text-white hover:bg-wanas-plum-deep" onClick={() => decide(application, 'approve')}>اعتماد</button>
                    <button className="min-h-9 rounded border border-red-300 px-3 text-xs font-bold text-red-700 hover:bg-red-50" onClick={() => decide(application, 'reject')}>رفض</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    {!loading && pagination?.last_page > 1 && <div className="flex justify-between rounded-xl bg-white p-3 text-sm"><span>صفحة {pagination.current_page} من {pagination.last_page}</span><div className="flex gap-2"><button disabled={pagination.current_page <= 1} className="rounded border px-3 py-2 disabled:opacity-40" onClick={() => change('page', pagination.current_page - 1)}>السابق</button><button disabled={pagination.current_page >= pagination.last_page} className="rounded border px-3 py-2 disabled:opacity-40" onClick={() => change('page', pagination.current_page + 1)}>التالي</button></div></div>}</div></AdminLayout>
}

export default AdminSpecialistApplicationsPage
