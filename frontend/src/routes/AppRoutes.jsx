import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import Home from '../pages/Home.jsx'
import SpecialistsPage from '../pages/SpecialistsPage.jsx'
import SpecialistDetailsPage from '../pages/SpecialistDetailsPage.jsx'
import GroupsPage from '../pages/GroupsPage.jsx'
import GroupDetailsPage from '../pages/GroupDetailsPage.jsx'
import EventsPage from '../pages/EventsPage.jsx'
import EventDetailsPage from '../pages/EventDetailsPage.jsx'
import Login from '../pages/Login.jsx'
import Register from '../pages/Register.jsx'
import NotFound from '../pages/NotFound.jsx'
import NotificationsPage from '../pages/NotificationsPage.jsx'
import MemberDashboard from '../pages/member/MemberDashboard.jsx'
import SpecialistReviewsPage from '../pages/specialist/SpecialistReviewsPage.jsx'
import SpecialistDashboard from '../pages/specialist/SpecialistDashboard.jsx'
import SpecialistAvailabilityPage from '../pages/specialist/SpecialistAvailabilityPage.jsx'
import SpecialistBookingsPage from '../pages/specialist/SpecialistBookingsPage.jsx'
import SpecialistBookingDetailsPage from '../pages/specialist/SpecialistBookingDetailsPage.jsx'
import SpecialistProfilePage from '../pages/specialist/SpecialistProfilePage.jsx'
import SpecialistEventsPage from '../pages/specialist/SpecialistEventsPage.jsx'
import SpecialistEventFormPage from '../pages/specialist/SpecialistEventFormPage.jsx'
import SpecialistEventDetailsPage from '../pages/specialist/SpecialistEventDetailsPage.jsx'
import FacilitatorReviewsPage from '../pages/facilitator/FacilitatorReviewsPage.jsx'
import FacilitatorDashboard from '../pages/facilitator/FacilitatorDashboard.jsx'
import FacilitatorGroupsPage from '../pages/facilitator/FacilitatorGroupsPage.jsx'
import FacilitatorGroupDetailsPage from '../pages/facilitator/FacilitatorGroupDetailsPage.jsx'
import FacilitatorRequestsPage from '../pages/facilitator/FacilitatorRequestsPage.jsx'
import FacilitatorRequestDetailsPage from '../pages/facilitator/FacilitatorRequestDetailsPage.jsx'
import FacilitatorEventsPage from '../pages/facilitator/FacilitatorEventsPage.jsx'
import FacilitatorEventDetailsPage from '../pages/facilitator/FacilitatorEventDetailsPage.jsx'
import FacilitatorEventFormPage from '../pages/facilitator/FacilitatorEventFormPage.jsx'
import AdminReviewsPage from '../pages/admin/AdminReviewsPage.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import ProfilePage from '../pages/ProfilePage.jsx'
import MyGroupsPage from '../pages/member/MyGroupsPage.jsx'
import MyEventsPage from '../pages/member/MyEventsPage.jsx'
import MyBookingsPage from '../pages/member/MyBookingsPage.jsx'
import FacilitatorApplicationPage from '../pages/FacilitatorApplicationPage.jsx'
import AIAssistantPage from '../pages/AIAssistantPage.jsx'
import AdminLoginPage from '../pages/admin/AdminLoginPage.jsx'
import AdminUsersPage from '../pages/admin/AdminUsersPage.jsx'
import AdminSpecialistApplicationsPage from '../pages/admin/AdminSpecialistApplicationsPage.jsx'
import AdminFacilitatorApplicationsPage from '../pages/admin/AdminFacilitatorApplicationsPage.jsx'
import AdminGroupsPage from '../pages/admin/AdminGroupsPage.jsx'
import AdminEventsPage from '../pages/admin/AdminEventsPage.jsx'
import AdminPaymentsPage from '../pages/admin/AdminPaymentsPage.jsx'
import AdminReportsPage from '../pages/admin/AdminReportsPage.jsx'
import AdminProfilePage from '../pages/admin/AdminProfilePage.jsx'

const OnlineMeetingPage = lazy(() => import('../pages/OnlineMeetingPage.jsx'))

function ProtectedPage({ children, allowedRoles, loginPath = '/login' }) {
  const location = useLocation()
  const { initialized, isAuthenticated, user } = useSelector((state) => state.auth)

  if (!initialized) {
    return <p className="min-h-screen bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ التحقق من تسجيل الدخول…</p>
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={loginPath}
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    )
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/" replace />
  }

  return children
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const previousPath = useRef(pathname)

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = previous }
  }, [])

  useLayoutEffect(() => {
    // Home handles its section anchors after rendering.
    if (!(pathname === '/' && hash) && (previousPath.current !== pathname || !hash)) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
    previousPath.current = pathname
  }, [pathname, hash])

  return null
}

function AppRoutes() {
  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/specialists" element={<SpecialistsPage />} />
      <Route path="/specialists/:id" element={<SpecialistDetailsPage />} />
      <Route path="/groups" element={<GroupsPage />} />
      <Route path="/groups/:id" element={<GroupDetailsPage />} />
      <Route path="/events" element={<EventsPage />} />
      <Route path="/events/:id" element={<EventDetailsPage />} />
      <Route path="/ai-assistant" element={<ProtectedPage allowedRoles={['member']}><AIAssistantPage /></ProtectedPage>} />
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/register" element={<Register />} />
      <Route path="/notifications" element={<ProtectedPage><NotificationsPage /></ProtectedPage>} />
      <Route path="/account/profile" element={<ProtectedPage><ProfilePage /></ProtectedPage>} />
      <Route path="/account/member/groups" element={<ProtectedPage allowedRoles={['member']}><MyGroupsPage /></ProtectedPage>} />
      <Route path="/account/member/events" element={<ProtectedPage allowedRoles={['member']}><MyEventsPage /></ProtectedPage>} />
      <Route path="/bookings/:id/meeting" element={<ProtectedPage><Suspense fallback={<p className="p-8 text-center text-wanas-muted" role="status">جاري تحميل الاستشارة...</p>}><OnlineMeetingPage /></Suspense></ProtectedPage>} />
      <Route path="/account/member/bookings" element={<ProtectedPage allowedRoles={['member']}><MyBookingsPage /></ProtectedPage>} />
      <Route path="/account/member/facilitator-application" element={<ProtectedPage allowedRoles={['member', 'facilitator']}><FacilitatorApplicationPage /></ProtectedPage>} />
      <Route path="/member/dashboard" element={<ProtectedPage allowedRoles={['member']}><MemberDashboard /></ProtectedPage>} />
      <Route path="/specialist/dashboard" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistDashboard /></ProtectedPage>} />
      <Route path="/specialist/availability" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistAvailabilityPage /></ProtectedPage>} />
      <Route path="/specialist/bookings" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistBookingsPage /></ProtectedPage>} />
      <Route path="/specialist/bookings/:id" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistBookingDetailsPage /></ProtectedPage>} />
      <Route path="/specialist/reviews" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistReviewsPage /></ProtectedPage>} />
      <Route path="/specialist/profile" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistProfilePage /></ProtectedPage>} />
      <Route path="/specialist/events/new" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistEventFormPage /></ProtectedPage>} />
      <Route path="/specialist/events/:id" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistEventDetailsPage /></ProtectedPage>} />
      <Route path="/specialist/events" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistEventsPage /></ProtectedPage>} />
      <Route path="/facilitator/dashboard" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorDashboard /></ProtectedPage>} />
      <Route path="/facilitator/groups" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorGroupsPage /></ProtectedPage>} />
      <Route path="/facilitator/groups/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorGroupDetailsPage /></ProtectedPage>} />
      <Route path="/facilitator/reviews" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorReviewsPage /></ProtectedPage>} />
      <Route path="/facilitator/requests" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorRequestsPage /></ProtectedPage>} />
      <Route path="/facilitator/requests/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorRequestDetailsPage /></ProtectedPage>} />
      <Route path="/facilitator/events" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventsPage /></ProtectedPage>} />
      <Route path="/facilitator/events/new" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventFormPage mode="create" /></ProtectedPage>} />
      <Route path="/facilitator/events/:id/edit" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventFormPage mode="edit" /></ProtectedPage>} />
      <Route path="/facilitator/events/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventDetailsPage /></ProtectedPage>} />
      <Route path="/admin/dashboard" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminDashboard /></ProtectedPage>} />
      <Route path="/admin/users" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminUsersPage /></ProtectedPage>} />
      <Route path="/admin/specialist-applications" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminSpecialistApplicationsPage /></ProtectedPage>} />
      <Route path="/admin/facilitator-applications" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminFacilitatorApplicationsPage /></ProtectedPage>} />
      <Route path="/admin/groups" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminGroupsPage /></ProtectedPage>} />
      <Route path="/admin/events" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminEventsPage /></ProtectedPage>} />
      <Route path="/admin/payments" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminPaymentsPage /></ProtectedPage>} />
      <Route path="/admin/reports" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminReportsPage /></ProtectedPage>} />
      <Route path="/admin/reviews" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminReviewsPage /></ProtectedPage>} />
      <Route path="/admin/profile" element={<ProtectedPage allowedRoles={['admin']} loginPath="/admin/login"><AdminProfilePage /></ProtectedPage>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  )
}

export default AppRoutes
