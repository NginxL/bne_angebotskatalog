import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { AuthConfig, Me } from '../../api/auth'

export interface Session {
  token: string
  /** Epoch milliseconds */
  expiresAt: number
  user: Me
}

export interface AuthState {
  /** null until GET /api/auth/config answered */
  config: AuthConfig | null
  session: Session | null
}

const initialState: AuthState = {
  config: null,
  session: null,
}

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setConfig: (state, action: PayloadAction<AuthConfig>) => {
      state.config = action.payload
    },
    loggedIn: (state, action: PayloadAction<Session>) => {
      state.session = action.payload
    },
    loggedOut: (state) => {
      state.session = null
    },
  },
})

export const { setConfig, loggedIn, loggedOut } = authSlice.actions

export default authSlice.reducer
