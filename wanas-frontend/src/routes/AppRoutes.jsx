import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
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
import MemberDashboard from '../pages/member/MemberDashboard.jsx'
import SpecialistDashboard from '../pages/specialist/SpecialistDashboard.jsx'
import SpecialistAvailabilityPage from '../pages/specialist/SpecialistAvailabilityPage.jsx'
import SpecialistBookingsPage from '../pages/specialist/SpecialistBookingsPage.jsx'
import SpecialistBookingDetailsPage from '../pages/specialist/SpecialistBookingDetailsPage.jsx'
import SpecialistProfilePage from '../pages/specialist/SpecialistProfilePage.jsx'
import FacilitatorDashboard from '../pages/facilitator/FacilitatorDashboard.jsx'
import FacilitatorGroupsPage from '../pages/facilitator/FacilitatorGroupsPage.jsx'
import FacilitatorGroupDetailsPage from '../pages/facilitator/FacilitatorGroupDetailsPage.jsx'
import FacilitatorRequestsPage from '../pages/facilitator/FacilitatorRequestsPage.jsx'
import FacilitatorRequestDetailsPage from '../pages/facilitator/FacilitatorRequestDetailsPage.jsx'
import FacilitatorEventsPage from '../pages/facilitator/FacilitatorEventsPage.jsx'
import FacilitatorEventDetailsPage from '../pages/facilitator/FacilitatorEventDetailsPage.jsx'
import FacilitatorEventFormPage from '../pages/facilitator/FacilitatorEventFormPage.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import ProfilePage from '../pages/ProfilePage.jsx'
import MyGroupsPage from '../pages/member/MyGroupsPage.jsx'
import MyEventsPage from '../pages/member/MyEventsPage.jsx'
import MyBookingsPage from '../pages/member/MyBookingsPage.jsx'
import FacilitatorApplicationPage from '../pages/FacilitatorApplicationPage.jsx'
import AIAssistantPage from '../pages/AIAssistantPage.jsx'

function ProtectedPage({ children, allowedRoles }) {
  const location = useLocation()
  const { initialized, isAuthenticated, user } = useSelector((state) => state.auth)

  if (!initialized) {
    return <p className="min-h-screen bg-wanas-cream p-8 text-center text-wanas-muted" role="status">جارٍ التحقق من تسجيل الدخول…</p>
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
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

function AppRoutes() {
  return (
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
      <Route path="/register" element={<Register />} />
      <Route path="/account/profile" element={<ProtectedPage><ProfilePage /></ProtectedPage>} />
      <Route path="/account/member/groups" element={<ProtectedPage allowedRoles={['member']}><MyGroupsPage /></ProtectedPage>} />
      <Route path="/account/member/events" element={<ProtectedPage allowedRoles={['member']}><MyEventsPage /></ProtectedPage>} />
      <Route path="/account/member/bookings" element={<ProtectedPage allowedRoles={['member']}><MyBookingsPage /></ProtectedPage>} />
      <Route path="/account/member/facilitator-application" element={<ProtectedPage allowedRoles={['member', 'facilitator']}><FacilitatorApplicationPage /></ProtectedPage>} />
      <Route path="/member/dashboard" element={<ProtectedPage allowedRoles={['member']}><MemberDashboard /></ProtectedPage>} />
      <Route path="/specialist/dashboard" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistDashboard /></ProtectedPage>} />
      <Route path="/specialist/availability" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistAvailabilityPage /></ProtectedPage>} />
      <Route path="/specialist/bookings" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistBookingsPage /></ProtectedPage>} />
      <Route path="/specialist/bookings/:id" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistBookingDetailsPage /></ProtectedPage>} />
      <Route path="/specialist/profile" element={<ProtectedPage allowedRoles={['specialist']}><SpecialistProfilePage /></ProtectedPage>} />
      <Route path="/facilitator/dashboard" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorDashboard /></ProtectedPage>} />
      <Route path="/facilitator/groups" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorGroupsPage /></ProtectedPage>} />
      <Route path="/facilitator/groups/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorGroupDetailsPage /></ProtectedPage>} />
      <Route path="/facilitator/requests" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorRequestsPage /></ProtectedPage>} />
      <Route path="/facilitator/requests/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorRequestDetailsPage /></ProtectedPage>} />
      <Route path="/facilitator/events" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventsPage /></ProtectedPage>} />
      <Route path="/facilitator/events/new" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventFormPage mode="create" /></ProtectedPage>} />
      <Route path="/facilitator/events/:id/edit" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventFormPage mode="edit" /></ProtectedPage>} />
      <Route path="/facilitator/events/:id" element={<ProtectedPage allowedRoles={['facilitator']}><FacilitatorEventDetailsPage /></ProtectedPage>} />
      <Route path="/admin/dashboard" element={<ProtectedPage allowedRoles={['admin']}><AdminDashboard /></ProtectedPage>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default AppRoutes
