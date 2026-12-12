import { useState } from 'react'
import axios from 'axios'
import { AuthContext } from './authState'
import { API_URL } from './apiConfig'


function readSavedSession() {
  try {
    return JSON.parse(localStorage.getItem('wanasSession')) || { user: null, token: null }
  } catch {
    return { user: null, token: null }
  }
}

export function AuthProvider({ children }) {
  const savedSession = readSavedSession()
  const [user, setUser] = useState(savedSession.user)
  const [token, setToken] = useState(savedSession.token)

  function saveSession(nextUser, nextToken) {
    setUser(nextUser)
    setToken(nextToken)
    localStorage.setItem('wanasSession', JSON.stringify({ user: nextUser, token: nextToken }))
  }

  async function login(email, password, isAdmin = false) {
    const endpoint = isAdmin ? '/admin/login' : '/login'
    const response = await axios.post(`${API_URL}${endpoint}`, { email, password })
    const account = response.data.user || response.data.admin
    if (!isAdmin && account?.role === 'admin') {
      throw new Error('Please use the admin login page.')
    }
    saveSession(account, response.data.token)
    return account
  }

  function completeRegistration(account, accessToken) {
    saveSession(account, accessToken)
  }

  async function logout() {
    if (token) {
      const endpoint = user?.role === 'admin' ? '/admin/logout' : '/logout'
      try {
        await axios.post(`${API_URL}${endpoint}`, {}, {
          headers: { Authorization: `Bearer ${token}` },
        })
      } finally {
        setUser(null)
        setToken(null)
        localStorage.removeItem('wanasSession')
      }
    } else {
      setUser(null)
      setToken(null)
      localStorage.removeItem('wanasSession')
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: Boolean(token && user), login, logout, completeRegistration }}>
      {children}
    </AuthContext.Provider>
  )
}

