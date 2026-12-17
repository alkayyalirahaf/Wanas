import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { rolePath } from './components/rolePath'
import AccountPage from './pages/AccountPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import GroupsPage from './pages/GroupsPage'
import FacilitatorApplicationPage from './pages/FacilitatorApplicationPage'
import GroupDetailsPage from './pages/GroupDetailsPage'
import MyGroupsPage from './pages/MyGroupsPage'
import EventsPage from './pages/EventsPage'
import EventDetailsPage from './pages/EventDetailsPage'
import ProfilePage from './pages/ProfilePage'
import SpecialistsPage from './pages/SpecialistsPage'
import SpecialistDetailsPage from './pages/SpecialistDetailsPage'
import MyBookingsPage from './pages/MyBookingsPage'
import MyEventsPage from './pages/MyEventsPage'
import AIAssistantPage from './pages/AIAssistantPage'
import { useAuth } from './context/authState'

function HomePageRoute() {
  const { isAuthenticated, user } = useAuth()
  if (isAuthenticated) return <Navigate to={rolePath(user.role)} replace />
  return <LandingPage />
}

function HomeRedirect() {
  const { isAuthenticated, user } = useAuth()
  return <Navigate to={isAuthenticated ? rolePath(user.role) : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePageRoute />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<LoginPage admin />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/groups" element={<GroupsPage />} />
      <Route path="/groups/:id" element={<GroupDetailsPage />} />
      <Route path="/events" element={<EventsPage />} />
      <Route path="/events/:id" element={<EventDetailsPage />} />
      <Route path="/ai-assistant" element={<ProtectedRoute><AIAssistantPage /></ProtectedRoute>} />
      <Route path="/specialists" element={<SpecialistsPage />} />
      <Route path="/specialists/:id" element={<SpecialistDetailsPage />} />
      <Route path="/account/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/account/member/groups" element={<ProtectedRoute allowedRoles={['member']}><MyGroupsPage /></ProtectedRoute>} />
      <Route path="/account/member/events" element={<ProtectedRoute allowedRoles={['member']}><MyEventsPage /></ProtectedRoute>} />
      <Route path="/account/member/bookings" element={<ProtectedRoute allowedRoles={['member']}><MyBookingsPage /></ProtectedRoute>} />
      <Route path="/account/:role" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
      <Route path="/account/member/facilitator-application" element={<ProtectedRoute allowedRoles={['member', 'facilitator']}><FacilitatorApplicationPage /></ProtectedRoute>} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  )
}
