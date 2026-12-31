import SpecialistLayout from '../../components/layout/SpecialistLayout.jsx'
import ReviewList from '../../components/reviews/ReviewList.jsx'

function SpecialistReviewsPage() {
  return (
    <SpecialistLayout>
      <header className="mb-5">
        <p className="font-semibold text-wanas-coral">مساحة الأخصائي</p>
        <h1 className="mt-2 text-2xl font-extrabold text-wanas-plum sm:text-3xl">التقييمات</h1>
        <p className="mt-2 leading-7 text-wanas-muted">اطّلع على تقييمات الجلسات الواردة إليك دون إظهار هوية أصحابها.</p>
      </header>
      <ReviewList endpoint="/specialist/reviews" allowReporting title="التقييمات الواردة" showReviewer={false} />
    </SpecialistLayout>
  )
}

export default SpecialistReviewsPage
