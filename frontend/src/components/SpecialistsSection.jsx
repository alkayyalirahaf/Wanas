import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance'
import { getApiError } from './apiMessages'
import './SpecialistsSection.css'

function specialistInitials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('') || 'و'
}

function specialistPrice(price) {
  if (price === null || price === undefined || price === '') return 'السعر عند التواصل'
  return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 2 }).format(Number(price))
}

const emptyFilters = { search: '', specialty: '', city: '', minPrice: '', maxPrice: '' }
const PRICE_SLIDER_MAX = 501
const PRICE_SLIDER_STEP = 1

function formatFilterPrice(value) {
  return `${new Intl.NumberFormat('ar-JO', { maximumFractionDigits: 0 }).format(Number(value))} د.أ`
}

export default function SpecialistsSection({ showAll = false, lazyLoad = false }) {
  const [specialists, setSpecialists] = useState([])
  const [shouldLoad, setShouldLoad] = useState(!lazyLoad || typeof IntersectionObserver === 'undefined')
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [error, setError] = useState('')
  const [failedPage, setFailedPage] = useState(null)
  const [initialLoading, setInitialLoading] = useState(showAll)
  const [loadingMore, setLoadingMore] = useState(false)
  const [filterInputs, setFilterInputs] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const [filterChangeVersion, setFilterChangeVersion] = useState(0)
  const [settledFilterVersion, setSettledFilterVersion] = useState(0)
  const [landingLoaded, setLandingLoaded] = useState(false)
  const sectionRef = useRef(null)
  const endRef = useRef(null)
  const activeControllerRef = useRef(null)
  const requestVersionRef = useRef(0)
  const requestedPagesRef = useRef(new Set())
  const queryReadyRef = useRef(false)
  const loadMoreRef = useRef(() => {})
  const loading = showAll ? initialLoading : shouldLoad && !landingLoaded

  useEffect(() => {
    if (!lazyLoad || shouldLoad) return undefined

    let isCurrent = true
    const observer = new IntersectionObserver((entries) => {
      if (isCurrent && entries.some((entry) => entry.isIntersecting)) setShouldLoad(true)
    }, { rootMargin: '300px 0px' })

    if (sectionRef.current) observer.observe(sectionRef.current)

    return () => {
      isCurrent = false
      observer.disconnect()
    }
  }, [lazyLoad, shouldLoad])

  useEffect(() => {
    if (showAll || !shouldLoad) return undefined

    let isCurrent = true
    const controller = new AbortController()
    axiosInstance.get('/specialists', { params: { page: 1 }, skipAuth: true, signal: controller.signal })
      .then((response) => {
        if (!isCurrent) return
        setSpecialists(response.data?.data || [])
        setPagination({
          current_page: response.data?.current_page || 1,
          last_page: response.data?.last_page || 1,
          total: response.data?.total || response.data?.data?.length || 0,
        })
        setError('')
      })
      .catch((requestError) => { if (isCurrent && !controller.signal.aborted) setError(getApiError(requestError)) })
      .finally(() => { if (isCurrent) setLandingLoaded(true) })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [showAll, shouldLoad])

  function requestSpecialistPage(requestedPage, activeFilters, requestVersion) {
    if (requestVersion !== requestVersionRef.current || requestedPagesRef.current.has(requestedPage)) return

    requestedPagesRef.current.add(requestedPage)
    const controller = new AbortController()
    activeControllerRef.current = controller
    queryReadyRef.current = true

    if (requestedPage === 1) {
      setInitialLoading(true)
      setLoadingMore(false)
    } else {
      setLoadingMore(true)
    }
    setError('')
    setFailedPage(null)

    const params = { page: requestedPage }
    Object.entries(activeFilters).forEach(([key, value]) => {
      if (value !== '') params[key] = value
    })

    axiosInstance.get('/specialists', { params, skipAuth: true, signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted || requestVersion !== requestVersionRef.current) return

        const result = response.data || {}
        const nextSpecialists = Array.isArray(result.data) ? result.data : []

        setSpecialists((current) => {
          if (requestedPage === 1) return nextSpecialists

          const existingIds = new Set(current.map((specialist) => specialist.id))
          return [...current, ...nextSpecialists.filter((specialist) => !existingIds.has(specialist.id))]
        })
        setPagination({
          current_page: result.current_page || requestedPage,
          last_page: result.last_page || 1,
          total: result.total || nextSpecialists.length,
        })
      })
      .catch((requestError) => {
        if (controller.signal.aborted || requestVersion !== requestVersionRef.current) return
        requestedPagesRef.current.delete(requestedPage)
        setError(getApiError(requestError))
        setFailedPage(requestedPage)
      })
      .finally(() => {
        if (controller.signal.aborted || requestVersion !== requestVersionRef.current) return
        if (requestedPage === 1) setInitialLoading(false)
        else setLoadingMore(false)
      })
  }

  function resetResultsForFilters() {
    requestVersionRef.current += 1
    queryReadyRef.current = false
    activeControllerRef.current?.abort()
    requestedPagesRef.current.clear()
    setSpecialists([])
    setPagination({ current_page: 1, last_page: 1, total: 0 })
    setInitialLoading(true)
    setLoadingMore(false)
    setError('')
    setFailedPage(null)
  }

  useEffect(() => {
    if (!showAll || !shouldLoad) return undefined

    const requestVersion = requestVersionRef.current
    const timer = window.setTimeout(() => {
      requestSpecialistPage(1, filters, requestVersion)
    }, 0)

    return () => {
      window.clearTimeout(timer)
      activeControllerRef.current?.abort()
    }
  }, [showAll, shouldLoad, filters, settledFilterVersion])

  useEffect(() => {
    if (!showAll) return undefined

    const timer = window.setTimeout(() => {
      const nextFilters = {
        search: filterInputs.search.trim(),
        specialty: filterInputs.specialty.trim(),
        city: filterInputs.city.trim(),
        minPrice: filterInputs.minPrice,
        maxPrice: filterInputs.maxPrice,
      }
      setFilters((current) => Object.keys(nextFilters).every((key) => current[key] === nextFilters[key]) ? current : nextFilters)
      setSettledFilterVersion(filterChangeVersion)
    }, 350)

    return () => window.clearTimeout(timer)
  }, [showAll, filterInputs, filterChangeVersion])

  useEffect(() => {
    loadMoreRef.current = () => {
      if (!showAll || initialLoading || loadingMore || error || !queryReadyRef.current) return
      if (pagination.current_page >= pagination.last_page) return

      requestSpecialistPage(pagination.current_page + 1, filters, requestVersionRef.current)
    }
  })

  useEffect(() => {
    if (!showAll || !endRef.current) return undefined

    let isCurrent = true
    const observer = new IntersectionObserver((entries) => {
      if (isCurrent && entries.some((entry) => entry.isIntersecting)) loadMoreRef.current()
    }, { rootMargin: '300px 0px' })

    observer.observe(endRef.current)

    return () => {
      isCurrent = false
      observer.disconnect()
      activeControllerRef.current?.abort()
    }
  }, [showAll])

  function updateFilter(name, value) {
    resetResultsForFilters()
    setFilterInputs((current) => ({ ...current, [name]: value }))
    setFilterChangeVersion((current) => current + 1)
  }

  function retryFailedPage() {
    if (!failedPage) return
    requestSpecialistPage(failedPage, filters, requestVersionRef.current)
  }

  return (
    <section ref={sectionRef} className="content-section specialists-section" id="specialists">
      <div className="section-heading-row">
        <div className="section-heading-copy"><span className="section-kicker">دعم مهني موثوق</span><h2>أخصائيون يبدؤون معك <em>من الإصغاء</em></h2><p>تعرّف على مختصين معتمدين، واختر المساحة المهنية التي تناسبك.</p></div>
        {showAll && <span className="section-side-note">كل شخص يستحق أن يجد من يصغي إليه</span>}
      </div>

      {showAll && (
        <div className="mb-8 grid gap-4 rounded-2xl border border-[#E9DCCB] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-2 block text-sm font-semibold text-[#49324F]">ابحث بالاسم أو التخصص</span>
            <input className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 text-[#49324F] outline-none placeholder:text-[#9A9198] focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" type="search" value={filterInputs.search} onChange={(event) => updateFilter('search', event.target.value)} placeholder="مثال: دعم نفسي" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#49324F]">التخصص</span>
            <input className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 text-[#49324F] outline-none placeholder:text-[#9A9198] focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" type="search" value={filterInputs.specialty} onChange={(event) => updateFilter('specialty', event.target.value)} placeholder="اكتب التخصص" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#49324F]">المدينة</span>
            <input className="w-full rounded-xl border border-[#DDD3C9] bg-white px-4 py-3 text-[#49324F] outline-none placeholder:text-[#9A9198] focus:border-[#9B718C] focus:ring-2 focus:ring-[#EDE3EA]" type="search" value={filterInputs.city} onChange={(event) => updateFilter('city', event.target.value)} placeholder="اكتب المدينة" />
          </label>
          <div className="block sm:col-span-2 lg:col-span-3">
            <div className="flex items-center justify-between gap-4 text-sm font-semibold text-[#49324F]">
              <span>سعر الجلسة</span>
              <span className="flex flex-wrap justify-end gap-x-2 text-[#645D65]" aria-live="polite">
                <span>الأقل: {filterInputs.minPrice === '' ? 'أي سعر' : formatFilterPrice(filterInputs.minPrice)}</span>
                <span aria-hidden="true">·</span>
                <span>الأعلى: {filterInputs.maxPrice === '' ? 'بلا حد أعلى' : formatFilterPrice(filterInputs.maxPrice)}</span>
              </span>
            </div>
            <div
              className="specialist-price-slider mt-3"
              dir="ltr"
              style={{
                '--price-range-start': `${(Number(filterInputs.minPrice || 0) / PRICE_SLIDER_MAX) * 100}%`,
                '--price-range-end': `${(Number(filterInputs.maxPrice || PRICE_SLIDER_MAX) / PRICE_SLIDER_MAX) * 100}%`,
              }}
            >
              <div className="specialist-price-slider-track" aria-hidden="true"></div>
              <div className="specialist-price-slider-fill" aria-hidden="true"></div>
              <input
                className="specialist-price-slider-input"
                type="range"
                min="0"
                max={PRICE_SLIDER_MAX}
                step={PRICE_SLIDER_STEP}
                value={Number(filterInputs.minPrice || 0)}
                aria-label="أقل سعر للجلسة"
                onChange={(event) => {
                  const upperValue = Number(filterInputs.maxPrice || PRICE_SLIDER_MAX)
                  const value = Math.min(Number(event.target.value), upperValue - PRICE_SLIDER_STEP)
                  updateFilter('minPrice', value <= 0 ? '' : String(value))
                }}
              />
              <input
                className="specialist-price-slider-input specialist-price-slider-upper"
                type="range"
                min="0"
                max={PRICE_SLIDER_MAX}
                step={PRICE_SLIDER_STEP}
                value={Number(filterInputs.maxPrice || PRICE_SLIDER_MAX)}
                aria-label="أعلى سعر للجلسة"
                onChange={(event) => {
                  const lowerValue = Number(filterInputs.minPrice || 0)
                  const value = Math.max(Number(event.target.value), lowerValue + PRICE_SLIDER_STEP)
                  updateFilter('maxPrice', value >= PRICE_SLIDER_MAX ? '' : String(value))
                }}
              />
            </div>
            <p className="mt-1 text-xs text-[#766D75]">حرّك المقبض الأعلى إلى أقصى اليمين لإزالة الحد الأعلى للسعر.</p>
          </div>
        </div>
      )}

      {loading && <div className="section-state" role="status">جارٍ تحميل الأخصائيين…</div>}
      {!loading && error && specialists.length === 0 && <div className="section-state error-state" role="alert">{error}{showAll && <button className="mt-3 block font-semibold underline" type="button" onClick={retryFailedPage}>إعادة المحاولة</button>}</div>}
      {!loading && !error && specialists.length === 0 && <div className="section-state empty-state">لا يوجد أخصائيون متاحون للعرض حالياً. تفقّد الصفحة لاحقاً.</div>}
      {!loading && specialists.length > 0 && <div className="specialist-grid">
        {(showAll ? specialists : specialists.slice(0, 3)).map((specialist) => {
          const name = specialist.user?.name || 'مختص'
          const image = specialist.user?.profileImageUrl
          return (
            <article className="specialist-card" key={specialist.id}>
              <div className="specialist-card-top"><div className="specialist-avatar"><span>{specialistInitials(name)}</span>{image && <img src={image} alt={name} loading="lazy" onError={(event) => event.currentTarget.remove()} />}</div><span className="verified-mark" title="أخصائي معتمد" aria-label="أخصائي معتمد">✓</span></div>
              <div className="specialist-card-body"><span className="specialty-tag">{specialist.specialty || 'دعم مهني'}</span><h3>{name}</h3>{specialist.bio && <p>{specialist.bio}</p>}
                <div className="specialist-meta">{specialist.city && <span><i>⌖</i>{specialist.city}</span>}<span><i>◷</i>{specialistPrice(specialist.price)} <small>/ جلسة</small></span></div>
                <Link className="card-action" to={`/specialists/${specialist.id}`}>عرض التفاصيل<span aria-hidden="true">←</span></Link>
              </div>
            </article>
          )
        })}
      </div>}

      {!showAll && !loading && !error && pagination.total > 3 && (
        <div className="mt-8 flex justify-center">
          <Link className="button-text" to="/specialists">عرض الكل <span aria-hidden="true">←</span></Link>
        </div>
      )}
      {showAll && error && specialists.length > 0 && <div className="section-state error-state" role="alert">{error}<button className="mt-3 block font-semibold underline" type="button" onClick={retryFailedPage}>إعادة المحاولة</button></div>}
      {showAll && loadingMore && <div className="py-5 text-center text-sm text-[#645D65]" role="status">جارٍ تحميل المزيد من الأخصائيين…</div>}
      {showAll && !loading && !error && specialists.length > 0 && pagination.current_page >= pagination.last_page && <div className="py-5 text-center text-sm text-[#645D65]" role="status">وصلت إلى نهاية قائمة الأخصائيين.</div>}
      {showAll && <div ref={endRef} className="h-1" aria-hidden="true"></div>}
    </section>
  )
}
