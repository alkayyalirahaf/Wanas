import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'

function PublicLayout({ children }) {
  return (
    <div className="public-layout" dir="rtl" lang="ar">
      <Navbar />
      {children}
      <Footer />
    </div>
  )
}

export default PublicLayout
