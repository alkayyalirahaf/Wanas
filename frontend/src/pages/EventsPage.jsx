import EventsSection from '../components/EventsSection'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import '../styles/pages/LandingPage.css'

export default function EventsPage() {
  return (
    <div className="landing-page" dir="rtl" lang="ar">
      <Navbar />
      <main className="landing-main-content">
        <EventsSection showAll />
      </main>
      <Footer />
    </div>
  )
}
