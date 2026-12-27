import AppRoutes from './routes/AppRoutes.jsx'
import { useDispatch } from 'react-redux'
import { getCurrentUser } from './features/auth/authSlice'
import { useEffect } from 'react'


function App() {

  const dispatch = useDispatch()

  useEffect(() => {
    dispatch(getCurrentUser())
  }, [dispatch])


  return <AppRoutes />
}

export default App
