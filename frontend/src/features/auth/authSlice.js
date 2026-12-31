import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api, { getCsrfCookie } from '../../services/axios'

const initialState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  error: null,
  initialized: false,
  currentUserRequestId: null,
  logoutLoading: false,
  logoutError: null,
}

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      await getCsrfCookie()

      const response = await api.post('/login', credentials)

      return response.data.user
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Login failed'
      )
    }
  }
)

export const loginAdmin = createAsyncThunk(
  'auth/loginAdmin',
  async (credentials, { rejectWithValue }) => {
    try {
      await getCsrfCookie()
      const response = await api.post('/admin/login', credentials)
      return response.data.admin
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'تعذر تسجيل دخول المسؤول.')
    }
  }
)

export const getCurrentUser = createAsyncThunk(
  'auth/getCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/me')
      const user = response.data.user

      if (user?.role === 'admin') {
        const adminResponse = await api.get('/admin/me')
        return adminResponse.data.admin
      }

      return user
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to get user'
      )
    }
  }
)

// Logout user
export const logoutUser = createAsyncThunk(
  'auth/logoutUser',
  async (_, { rejectWithValue }) => {
    try {
      await api.post('/logout')
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Logout failed'
      )
    }
  }
)

export const logoutAdmin = createAsyncThunk(
  'auth/logoutAdmin',
  async (_, { rejectWithValue }) => {
    try {
      await api.post('/admin/logout')
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'تعذر تسجيل الخروج.')
    }
  }
)

const authSlice = createSlice({
  name: 'auth',
  initialState,

  reducers: {
    setCredentials: (state, action) => {
      state.currentUserRequestId = null
      state.user = action.payload
      state.isAuthenticated = true
      state.error = null
    },

    logout: (state) => {
      state.currentUserRequestId = null
      state.user = null
      state.isAuthenticated = false
      state.error = null
      state.initialized = true
    },

    setInitialized: (state) => {
      state.initialized = true
    },
  },

  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        // Ignore an older /me response that finishes after this login.
        state.currentUserRequestId = null
        state.loading = false
        state.user = action.payload
        state.isAuthenticated = true
        state.initialized = true
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
      .addCase(loginAdmin.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loginAdmin.fulfilled, (state, action) => {
        state.currentUserRequestId = null
        state.loading = false
        state.user = action.payload
        state.isAuthenticated = true
        state.initialized = true
      })
      .addCase(loginAdmin.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })

      // Get current user
      .addCase(getCurrentUser.pending, (state, action) => {
        state.currentUserRequestId = action.meta.requestId
        state.loading = true
        state.error = null
      })
      .addCase(getCurrentUser.fulfilled, (state, action) => {
        if (state.currentUserRequestId !== action.meta.requestId) return

        state.currentUserRequestId = null
        state.loading = false
        state.user = action.payload
        state.isAuthenticated = true
        state.initialized = true
      })
      .addCase(getCurrentUser.rejected, (state, action) => {
        if (state.currentUserRequestId !== action.meta.requestId) return

        state.currentUserRequestId = null
        state.loading = false
        state.user = null
        state.isAuthenticated = false
        state.initialized = true
        state.error = action.payload
      })

      // Logout
      .addCase(logoutUser.pending, (state) => {
        state.logoutLoading = true
        state.logoutError = null
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.currentUserRequestId = null
        state.logoutLoading = false
        state.user = null
        state.isAuthenticated = false
        state.error = null
        state.logoutError = null
        state.initialized = true
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.logoutLoading = false
        state.logoutError = action.payload
      })
      .addCase(logoutAdmin.pending, (state) => {
        state.logoutLoading = true
        state.logoutError = null
      })
      .addCase(logoutAdmin.fulfilled, (state) => {
        state.currentUserRequestId = null
        state.logoutLoading = false
        state.user = null
        state.isAuthenticated = false
        state.error = null
        state.logoutError = null
        state.initialized = true
      })
      .addCase(logoutAdmin.rejected, (state, action) => {
        state.logoutLoading = false
        state.logoutError = action.payload
      })
  },
})

export default authSlice.reducer

export const {
  setCredentials,
  logout,
  setInitialized,
} = authSlice.actions
