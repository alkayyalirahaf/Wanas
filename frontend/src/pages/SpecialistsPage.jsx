import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SpecialistsSection from '../components/SpecialistsSection'
import '../styles/pages/LandingPage.css'

export default function SpecialistsPage() {
  return (
    <div className="landing-page" dir="rtl" lang="ar">
      <Navbar />
      <main className="landing-main-content">
        <SpecialistsSection showAll />
      </main>
      <Footer />
    </div>
  )
}
