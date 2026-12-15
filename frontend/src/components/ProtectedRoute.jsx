import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/authState'
import { rolePath } from './rolePath'


export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user } = useAuth()
  const { role } = useParams()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (role && role !== user.role) return <Navigate to={rolePath(user.role)} replace />
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to={rolePath(user.role)} replace />
  return children
}
