import { combineReducers, configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice'
import institutionsReducer from './slices/institutionsSlice'
import offersReducer from './slices/offersSlice'
import { loadSession, saveSession } from './sessionStorage'

const rootReducer = combineReducers({
  auth: authReducer,
  institutions: institutionsReducer,
  offers: offersReducer,
})

export type RootState = ReturnType<typeof rootReducer>

/** A new store; tests use it to start from a given state. */
export const makeStore = (preloadedState?: Partial<RootState>) =>
  configureStore({ reducer: rootReducer, preloadedState })

export const store = makeStore({ auth: { config: null, session: loadSession() } })

let savedSession = store.getState().auth.session
store.subscribe(() => {
  const { session } = store.getState().auth
  if (session !== savedSession) {
    savedSession = session
    saveSession(session)
  }
})

export type AppStore = ReturnType<typeof makeStore>
export type AppDispatch = AppStore['dispatch']

export const authSelector = (state: RootState) => state.auth
export const institutionsSelector = (state: RootState) => state.institutions
export const offersSelector = (state: RootState) => state.offers
