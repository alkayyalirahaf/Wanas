import axios from 'axios'
import { API_URL } from '../context/apiConfig'

const axiosInstance = axios.create({ baseURL: API_URL })

axiosInstance.interceptors.request.use((config) => {
  const skipAuth = config.skipAuth
  delete config.skipAuth

  if (skipAuth) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Authorization')
    } else {
      delete config.headers.Authorization
    }
    return config
  }

  try {
    const savedSession = JSON.parse(localStorage.getItem('wanasSession'))
    const token = savedSession?.token

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // Continue without authentication when the saved session is missing or invalid.
  }

  return config
})

export default axiosInstance
