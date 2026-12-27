import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import api from '../services/axios.js'

const topics = {
  'cancer-survivors': 'التعافي من السرطان',
  'cancer-caregivers': 'مقدمو رعاية مرضى السرطان',
  'fertility-ivf': 'الخصوبة وأطفال الأنابيب',
  'addiction-recovery': 'التعافي من الإدمان',
}

function GroupsPage() {
  const [groups, setGroups] = useState([])
  const [search, setSearch] = useState('')
  const [topic, setTopic] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    async function fetchGroups() {
      setLoading(true)
      setError(false)

      try {
        const response = await api.get('/groups', {
          params: {
            search: search || undefined,
            topic: topic || undefined,
            page,
          },
        })

        if (!isCurrent) return

        setGroups(Array.isArray(response.data?.data) ? response.data.data : [])
        setLastPage(response.data?.last_page || 1)
        setTotal(response.data?.total || 0)
      } catch {
        if (isCurrent) setError(true)
      } finally {
        if (isCurrent) setLoading(false)
      }
    }

    fetchGroups()

    return () => {
      isCurrent = false
    }
  }, [search, topic, page, retryCount])

  function changeSearch(value) {
    setSearch(value)
    setPage(1)
  }

  function changeTopic(value) {
    setTopic(value)
    setPage(1)
  }

  return (
    <PublicLayout>
      <main className="min-h-[60vh] bg-wanas-cream text-wanas-plum">
        <section className="bg-linear-to-b from-[#f3ede5] to-wanas-cream px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-14">
          <div className="mx-auto max-w-7xl">
            <p className="mb-3 font-semibold text-wanas-coral">مساحات آمنة للتواصل</p>
            <h1 className="max-w-3xl text-3xl leading-tight font-bold sm:text-4xl lg:text-5xl">
              مجتمعات تشبهك وتفهم تجربتك
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-wanas-muted sm:text-lg">
              اكتشف مجموعات الدعم في وَنَس، وتواصل مع أشخاص يشاركونك الاهتمامات والتجارب في بيئة تحترم الخصوصية.
            </p>

            <div className="mt-8 grid gap-3 rounded-2xl border border-wanas-line bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,280px)] sm:p-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">ابحث في المجموعات</span>
                <input
                  className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none placeholder:text-[#9a9198] focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]"
                  type="search"
                  value={search}
                  onChange={(event) => changeSearch(event.target.value)}
                  placeholder="اكتب اسم المجموعة أو وصفها"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">الموضوع</span>
                <select
                  className="w-full rounded-xl border border-[#ddd3c9] bg-white px-4 py-3 text-wanas-plum outline-none focus:border-wanas-lavender focus:ring-2 focus:ring-[#ede3ea]"
                  value={topic}
                  onChange={(event) => changeTopic(event.target.value)}
                >
                  <option value="">كل الموضوعات</option>
                  {Object.entries(topics).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6">
            <h2 className="text-2xl font-bold">مجموعات الدعم</h2>
            {!loading && !error && (
              <p className="mt-1 text-sm text-wanas-muted">{total} مجموعة متاحة</p>
            )}
          </div>

          {loading && (
            <p className="rounded-2xl border border-wanas-line bg-white p-8 text-center text-wanas-muted" role="status">
              جارٍ تحميل المجموعات…
            </p>
          )}
          {!loading && error && (
            <div className="rounded-2xl border border-[#e6b9b2] bg-[#fff4f1] p-6 text-center text-[#8f433c]" role="alert">
              <p>تعذر تحميل المجموعات حالياً.</p>
              <button
                className="mt-3 font-semibold underline"
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                إعادة المحاولة
              </button>
            </div>
          )}
          {!loading && !error && groups.length === 0 && (
            <p className="rounded-2xl border border-wanas-line bg-white p-8 text-center text-wanas-muted">
              لا توجد مجموعات متاحة بهذه الخيارات حالياً.
            </p>
          )}
          {!loading && !error && groups.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => (
                <article key={group.id} className="flex h-full flex-col overflow-hidden rounded-3xl border border-wanas-line bg-white shadow-sm">
                  <Link
                    className="flex flex-1 flex-col rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wanas-coral"
                    to={`/groups/${group.id}`}
                    aria-label={`عرض تفاصيل مجموعة ${group.title}`}
                  >
                    <div className="flex h-44 items-center justify-center bg-linear-to-br from-[#f3ede5] to-wanas-beige">
                      {group.coverImageUrl ? (
                        <img className="h-full w-full object-cover" src={group.coverImageUrl} alt="" />
                      ) : (
                        <span className="flex size-20 items-center justify-center rounded-full border border-white/70 bg-white/70 text-4xl font-bold text-wanas-lavender" aria-hidden="true">
                          و
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-5 pb-0 sm:p-6 sm:pb-0">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-[#f5ebe5] px-3 py-1 text-sm font-semibold text-wanas-coral">
                          {topics[group.topic] || group.topic || 'مجتمع دعم'}
                        </span>
                        <span className="rounded-full bg-[#eef3ed] px-3 py-1 text-sm text-[#49654f]">
                          {group.isPrivate ? 'مجموعة خاصة' : 'مجموعة عامة'}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold">{group.title}</h3>
                      <p className="mt-3 min-h-12 flex-1 whitespace-pre-line leading-7 text-wanas-muted">
                        {group.description || 'مساحة آمنة للتواصل وتبادل الخبرات والدعم.'}
                      </p>
                      {group.memberships_count != null && (
                        <p className="mt-4 text-sm text-wanas-muted">
                          {group.memberships_count} أعضاء نشطون
                        </p>
                      )}
                    </div>
                  </Link>
                  <div className="mt-auto p-5 pt-5 sm:p-6 sm:pt-5">
                    <Link
                      className="block w-full rounded-xl bg-wanas-plum px-5 py-3 text-center font-semibold text-white transition hover:bg-wanas-plum-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wanas-coral"
                      to={`/groups/${group.id}`}
                    >
                      عرض تفاصيل المجموعة
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && !error && lastPage > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="صفحات المجموعات">
              <button
                className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                السابق
              </button>
              <span className="text-sm text-wanas-muted">صفحة {page} من {lastPage}</span>
              <button
                className="rounded-lg border border-wanas-beige bg-white px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((current) => current + 1)}
              >
                التالي
              </button>
            </nav>
          )}
        </section>
      </main>
    </PublicLayout>
  )
}

export default GroupsPage
