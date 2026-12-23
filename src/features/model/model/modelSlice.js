import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request, toRejectValue } from '../../../shared/api/httpClient';
import { loggedOut } from '../../auth/model/authSlice';

// Реестр версий модели небольшой, поэтому загружается один раз целиком,
// а фильтр по статусу (?status=production|archived) работает на клиенте.
export const fetchModels = createAsyncThunk(
  'model/fetchAll',
  async (_, { signal, rejectWithValue }) => {
    try {
      return (await request('/models', { params: { _sort: 'id', _order: 'desc' }, signal })).data;
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  {
    // Уже загружено — повторный запрос не нужен
    condition: (_, { getState }) => getState().model.status !== 'succeeded',
  },
);

const initialState = { items: [], status: 'idle', error: null };

const modelSlice = createSlice({
  name: 'model',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchModels.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchModels.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchModels.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted ? null : (action.payload ?? { status: 0, message: action.error.message });
      })
      .addCase(loggedOut, () => initialState);
  },
});

export default modelSlice;
export const selectModels = (state) => state.model;
export const selectModelVersion = (state, version) => state.model.items.find((m) => m.version === version);
