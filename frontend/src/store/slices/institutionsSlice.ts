import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getInstitutions } from '../../api/institutions'
import type { Institution } from '../../types'

interface InstitutionsState {
  items: Institution[]
  /** The list arrived at least once; until then `items` is empty but not known to be. */
  loaded: boolean
  loading: boolean
  error: string | null
}

const initialState: InstitutionsState = {
  items: [],
  loaded: false,
  loading: false,
  error: null,
}

export const fetchInstitutions = createAsyncThunk('institutions/fetch', () => getInstitutions())

export const institutionsSlice = createSlice({
  name: 'institutions',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchInstitutions.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchInstitutions.fulfilled, (state, action) => {
        state.loading = false
        state.loaded = true
        state.items = action.payload
      })
      .addCase(fetchInstitutions.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message ?? 'Institutionen konnten nicht geladen werden'
      })
  },
})

export default institutionsSlice.reducer
