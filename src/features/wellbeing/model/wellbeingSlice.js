import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request, toRejectValue } from '../../../shared/api/httpClient';
import { loggedOut } from '../../auth/model/authSlice';

// «Моё самочувствие» — данные студента о САМОМ СЕБЕ.
// Все запросы идут на /me/..., и сервер сам определяет студента по токену:
// клиент не передаёт studentId, поэтому запросить чужие данные невозможно.

export const fetchMyCheckins = createAsyncThunk(
  'wellbeing/fetchCheckins',
  async (_, { signal, rejectWithValue }) => {
    try {
      return (await request('/me/checkins', { signal })).data;
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  { condition: (_, { getState }) => getState().wellbeing.checkins.status !== 'succeeded' },
);

export const submitCheckin = createAsyncThunk('wellbeing/submitCheckin', async (checkin, { rejectWithValue }) => {
  try {
    return (await request('/me/checkins', { method: 'POST', body: checkin })).data;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

export const fetchConsent = createAsyncThunk(
  'wellbeing/fetchConsent',
  async (_, { signal, rejectWithValue }) => {
    try {
      return (await request('/me/consent', { signal })).data.consent;
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  { condition: (_, { getState }) => getState().wellbeing.consent.status !== 'succeeded' },
);

export const updateConsent = createAsyncThunk('wellbeing/updateConsent', async (consent, { rejectWithValue }) => {
  try {
    return (await request('/me/consent', { method: 'PATCH', body: { consent } })).data.consent;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

const failed = (action) => action.payload ?? { status: 0, message: action.error.message };
const initialState = {
  checkins: { items: [], status: 'idle', error: null },
  consent: { value: null, status: 'idle', error: null, saving: false },
};

const wellbeingSlice = createSlice({
  name: 'wellbeing',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyCheckins.pending, (state) => {
        state.checkins.status = 'loading';
        state.checkins.error = null;
      })
      .addCase(fetchMyCheckins.fulfilled, (state, action) => {
        state.checkins = { items: action.payload, status: 'succeeded', error: null };
      })
      .addCase(fetchMyCheckins.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.checkins.status = action.meta.aborted ? 'idle' : 'failed';
        state.checkins.error = action.meta.aborted ? null : failed(action);
      })
      // Новая запись сразу добавляется в список — без повторной загрузки
      .addCase(submitCheckin.fulfilled, (state, action) => {
        state.checkins.items.push(action.payload);
      })
      .addCase(fetchConsent.pending, (state) => {
        state.consent.status = 'loading';
      })
      .addCase(fetchConsent.fulfilled, (state, action) => {
        state.consent = { value: action.payload, status: 'succeeded', error: null, saving: false };
      })
      .addCase(fetchConsent.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.consent.status = action.meta.aborted ? 'idle' : 'failed';
        state.consent.error = action.meta.aborted ? null : failed(action);
      })
      .addCase(updateConsent.pending, (state) => {
        state.consent.saving = true;
        state.consent.error = null;
      })
      .addCase(updateConsent.fulfilled, (state, action) => {
        state.consent.saving = false;
        state.consent.value = action.payload;
      })
      .addCase(updateConsent.rejected, (state, action) => {
        state.consent.saving = false;
        state.consent.error = failed(action);
      })
      .addCase(loggedOut, () => initialState);
  },
});

export default wellbeingSlice;
export const selectMyCheckins = (state) => state.wellbeing.checkins;
export const selectConsent = (state) => state.wellbeing.consent;
