import { useEffect, useState } from 'react'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import SpecialistCard from '../components/specialists/SpecialistCard.jsx'
import api from '../services/axios.js'

const emptyFilters = {
  search: '',
  city: '',
  minPrice: '',
  maxPrice: '',
}

const governorates = ['عمان', 'إربد', 'الزرقاء', 'البلقاء', 'الكرك', 'الطفيلة', 'معان', 'العقبة', 'جرش', 'عجلون', 'مادبا', 'المفرق']

function SpecialistsPage() {
  const [inputs, setInputs] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const [specialists, setSpecialists] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const invalidPrice = (
    (inputs.minPrice !== '' && Number(inputs.minPrice) < 0) ||
    (inputs.maxPrice !== '' && Number(inputs.maxPrice) < 0) ||
    (inputs.minPrice !== '' && inputs.maxPrice !== '' && Number(inputs.minPrice) > Number(inputs.maxPrice))
  )
  const hasSpecialists = specialists.length > 0

  // Wait briefly after typing before applying the filters.
  useEffect(() => {
    if (invalidPrice) return

    const nextFilters = {
      search: inputs.search.trim(),
      city: inputs.city.trim(),
      minPrice: inputs.minPrice,
      maxPrice: inputs.maxPrice,
    }

    const filtersAreUnchanged = (
      nextFilters.search === filters.search &&
      nextFilters.city === filters.city &&
      nextFilters.minPrice === filters.minPrice &&
      nextFilters.maxPrice === filters.maxPrice
    )

    if (filtersAreUnchanged) return

    const timer = window.setTimeout(() => {
      setSpecialists([])
      setPage(1)
      setLastPage(1)
      setLoading(true)
      setLoadingMore(false)
      setError(false)
      setFilters(nextFilters)
    }, 350)

    return () => window.clearTimeout(timer)
  }, [inputs, filters, invalidPrice])

  useEffect(() => {
    let isCurrent = true

    async function fetchSpecialists() {
      setLoading(page === 1)
      setLoadingMore(page > 1)
      setError(false)

      const params = { page }
      if (filters.search) params.search = filters.search
      if (filters.city) params.city = filters.city
      if (filters.minPrice) params.minPrice = filters.minPrice
      if (filters.maxPrice) params.maxPrice = filters.maxPrice

      try {
        const response = await api.get('/specialists', { params })
        if (!isCurrent) return

        const list = Array.isArray(response.data?.data) ? response.data.data : []

        if (page === 1) {
          setSpecialists(list)
        } else {
          setSpecialists((current) => [...current, ...list])
        }
        setLastPage(response.data?.last_page || 1)
      } catch {
        if (isCurrent) setError(true)
      } finally {
        if (isCurrent) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    }

    fetchSpecialists()
    return () => {
      isCurrent = false
    }
  }, [filters, page, retryCount])

  function updateInput(name, value) {
    setInputs((current) => ({ ...current, [name]: value }))
  }

  function resetFilters() {
    setInputs(emptyFilters)
    setFilters(emptyFilters)
    setPage(1)
    setLastPage(1)
    setSpecialists([])
    setLoading(true)
    setLoadingMore(false)
    setError(false)
    setRetryCount((count) => count + 1)
  }

  return (
    <PublicLayout>
      <div className="min-h-screen overflow-hidden bg-[#fffdf9] text-wanas-ink">
        <main className="mx-auto w-[min(100%_-_48px,1240px)] max-[720px]:w-[min(100%_-_40px,560px)] max-[480px]:w-[min(100%_-_32px,420px)]">
          <section className="border-b border-wanas-line pt-[77px] pb-[83px] scroll-mt-[25px] max-[720px]:pt-[58px] max-[720px]:pb-[62px]" id="specialists">
            <div className="mb-[30px] flex items-end justify-between gap-[28px] max-[720px]:mb-[22px]">
              <div className="max-w-[700px]">
                <span className="text-[13px] font-bold text-wanas-coral">دعم مهني موثوق</span>
                <h2 className="mt-[8px] mb-[7px] text-[clamp(28px,3.6vw,41px)] leading-[1.45] font-extrabold text-wanas-plum max-[720px]:text-[clamp(27px,7vw,36px)] max-[480px]:text-[27px]">أخصائيون يبدؤون معك <em className="text-wanas-coral not-italic">من الإصغاء</em></h2>
                <p className="m-0 text-[14px] leading-[1.8] text-wanas-muted">تعرّف على مختصين معتمدين، واختر المساحة المهنية التي تناسبك.</p>
              </div>
              <span className="max-w-[185px] border-s-2 border-wanas-coral ps-[14px] text-[11px] leading-[1.8] text-[#837a84] max-[1000px]:hidden">كل شخص يستحق أن يجد من يصغي إليه</span>
            </div>

            <div className="mb-8 grid grid-cols-4 items-end gap-x-[18px] gap-y-[14px] rounded-2xl border border-wanas-beige bg-[#fffdf9] px-5 py-4 shadow-[0_2px_8px_rgb(73_50_79/6%)] max-[767px]:grid-cols-1 max-[767px]:gap-3 max-[767px]:p-[14px]">
              <label className="col-span-2 block min-w-0 max-[767px]:col-span-full">
                <span className="mb-[5px] block text-[14px] font-semibold text-wanas-plum">ابحث بالاسم أو التخصص</span>
                <input className="min-h-10 w-full min-w-0 rounded-[9px] border border-[#d8ccdc] bg-white px-3 py-2 text-[14px] text-wanas-plum placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-offset-1 focus:outline-[#f3e5e0]"
                  type="search"
                  value={inputs.search}
                  onChange={(event) => updateInput('search', event.target.value)}
                  placeholder="مثال: دعم نفسي"
                />
              </label>
              <label className="col-span-2 block min-w-0 max-[767px]:col-span-full">
                <span className="mb-[5px] block text-[14px] font-semibold text-wanas-plum">المحافظة</span>
                <select className="min-h-10 w-full min-w-0 rounded-[9px] border border-[#d8ccdc] bg-white px-3 py-2 text-[14px] text-wanas-plum focus:border-wanas-coral focus:outline-2 focus:outline-offset-1 focus:outline-[#f3e5e0]"
                  value={inputs.city}
                  onChange={(event) => updateInput('city', event.target.value)}
                >
                  <option value="">جميع المحافظات</option>
                  {governorates.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
              </label>
              <div className="col-span-2 grid grid-cols-2 gap-3 max-[767px]:col-span-full">
                <label className="block min-w-0">
                  <span className="mb-[5px] block text-[14px] font-semibold text-wanas-plum">أقل سعر (د.أ)</span>
                  <input className="min-h-10 w-full min-w-0 rounded-[9px] border border-[#d8ccdc] bg-white px-3 py-2 text-[14px] text-wanas-plum placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-offset-1 focus:outline-[#f3e5e0]"
                    type="number"
                    min="0"
                    step="any"
                    value={inputs.minPrice}
                    onChange={(event) => updateInput('minPrice', event.target.value)}
                    placeholder="بدون حد أدنى"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="mb-[5px] block text-[14px] font-semibold text-wanas-plum">أعلى سعر (د.أ)</span>
                  <input className="min-h-10 w-full min-w-0 rounded-[9px] border border-[#d8ccdc] bg-white px-3 py-2 text-[14px] text-wanas-plum placeholder:text-[#958b96] focus:border-wanas-coral focus:outline-2 focus:outline-offset-1 focus:outline-[#f3e5e0]"
                    type="number"
                    min="0"
                    step="any"
                    value={inputs.maxPrice}
                    onChange={(event) => updateInput('maxPrice', event.target.value)}
                    placeholder="بلا حد أعلى"
                  />
                </label>
              </div>
              <div className="col-span-2 flex min-h-10 items-end max-[767px]:col-span-full">
                <button className="min-h-10 cursor-pointer rounded-[9px] border border-[#d8ccdc] bg-[#f3edf3] px-[14px] py-[6px] text-[14px] font-semibold text-wanas-plum hover:text-[#a35f56]" type="button" onClick={resetFilters}>
                  مسح الفلاتر
                </button>
              </div>
              {invalidPrice && (
                <p className="col-span-full text-[13px] text-[#974f48]" role="alert">
                  أدخل أسعاراً غير سالبة، بحيث لا يتجاوز أقل سعر أعلى سعر.
                </p>
              )}
        
            </div>

            {loading && <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-plum" role="status">جارٍ تحميل الأخصائيين…</div>}
            {!loading && error && (
              <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#e7b9ad] bg-[#fff7f3] p-[22px] text-center text-[14px] text-[#9b4f45]" role="alert">
                <div>
                  تعذر تحميل الأخصائيين حالياً.
                  <button className="mx-auto mt-2 block cursor-pointer font-semibold text-wanas-plum underline" type="button" onClick={() => setRetryCount((count) => count + 1)}>
                    إعادة المحاولة
                  </button>
                </div>
              </div>
            )}
            {!loading && !error && !hasSpecialists && (
              <div className="flex min-h-[116px] items-center justify-center border border-dashed border-[#d8ccdc] bg-wanas-cream p-[22px] text-center text-[14px] text-wanas-muted">
                لا يوجد أخصائيون متاحون للعرض حالياً. تفقّد الصفحة لاحقاً.
              </div>
            )}
            {!loading && hasSpecialists && (
              <div className="grid grid-cols-3 gap-5 max-[1000px]:grid-cols-2 max-[480px]:grid-cols-1 max-[480px]:gap-[15px]">
                {specialists.map((specialist) => (
                  <SpecialistCard key={specialist.id} specialist={specialist} />
                ))}
              </div>
            )}
            {loadingMore && <p className="py-5 text-center text-[12px] text-wanas-muted" role="status">جارٍ تحميل المزيد من الأخصائيين…</p>}
            {!loading && !error && hasSpecialists && page >= lastPage && (
              <p className="py-5 text-center text-[12px] text-wanas-muted" role="status">وصلت إلى نهاية قائمة الأخصائيين.</p>
            )}
            {!loading && !loadingMore && !error && page < lastPage && (
              <button className="mx-auto mt-2 block cursor-pointer font-semibold text-wanas-plum underline" type="button" onClick={() => setPage((current) => current + 1)}>
                تحميل المزيد
              </button>
            )}
          </section>
        </main>
      </div>
    </PublicLayout>
  )
}

export default SpecialistsPage
