import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request, toRejectValue } from '../../../shared/api/httpClient';
import { loggedOut } from '../../auth/model/authSlice';
import { rootReducer } from '../../../app/rootReducer';

export const fetchUsers = createAsyncThunk(
  'admin/fetchUsers',
  async (_, { signal, rejectWithValue }) => {
    try {
      return (await request('/users', { signal })).data;
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
);

export const changeUserRole = createAsyncThunk('admin/changeRole', async ({ id, role }, { rejectWithValue }) => {
  try {
    return (await request(`/users/${id}`, { method: 'PATCH', body: { role } })).data;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

const initialState = { users: [], status: 'idle', error: null, savingId: null, saveError: null };

// Lazy-срез: попадает в store только при первом открытии /admin.
const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.users = action.payload;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted ? null : (action.payload ?? { status: 0, message: action.error.message });
      })
      .addCase(changeUserRole.pending, (state, action) => {
        state.savingId = action.meta.arg.id;
        state.saveError = null;
      })
      .addCase(changeUserRole.fulfilled, (state, action) => {
        state.savingId = null;
        state.users = state.users.map((u) => (u.id === action.payload.id ? action.payload : u));
      })
      .addCase(changeUserRole.rejected, (state, action) => {
        state.savingId = null;
        state.saveError = action.payload ?? { status: 0, message: action.error.message };
      })
      .addCase(loggedOut, () => initialState);
  },
}).injectInto(rootReducer);

export default adminSlice;
export const selectAdmin = (state) => adminSlice.selectSlice(state);
