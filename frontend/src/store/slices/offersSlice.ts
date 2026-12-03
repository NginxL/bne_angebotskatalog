import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getOffers } from '../../api/offers'
import type { Offer } from '../../types'

interface OffersState {
  items: Offer[]
  /** The list arrived at least once; until then `items` is empty but not known to be. */
  loaded: boolean
  loading: boolean
  error: string | null
}

const initialState: OffersState = {
  items: [],
  loaded: false,
  loading: false,
  error: null,
}

export const fetchOffers = createAsyncThunk('offers/fetch', () => getOffers())

export const offersSlice = createSlice({
  name: 'offers',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchOffers.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchOffers.fulfilled, (state, action) => {
        state.loading = false
        state.loaded = true
        state.items = action.payload
      })
      .addCase(fetchOffers.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message ?? 'Angebote konnten nicht geladen werden'
      })
  },
})

export default offersSlice.reducer
