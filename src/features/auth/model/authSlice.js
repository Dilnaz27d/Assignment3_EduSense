import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request, toRejectValue } from '../../../shared/api/httpClient';
import { session } from '../../../shared/auth/session';

// Вход в систему: POST /auth/login -> { token, user }
export const login = createAsyncThunk('auth/login', async ({ email, password }, { rejectWithValue }) => {
  try {
    const { data } = await request('/auth/login', { method: 'POST', body: { email, password } });
    session.save(data);
    return data.user;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

const saved = session.load();

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: saved?.user ?? null, status: 'idle', error: null, logoutReason: null },
  reducers: {
    // reason: 'manual' — нажата кнопка Log out; 'expired' — сервер ответил 401
    loggedOut(state, action) {
      state.user = null;
      state.status = 'idle';
      state.error = null;
      state.logoutReason = action.payload ?? 'manual';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.user = action.payload;
        state.logoutReason = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload?.message ?? action.error.message;
      });
  },
});

export const { loggedOut } = authSlice.actions;
export default authSlice;

// Выход: очистить сессию (побочный эффект) и отправить обычное действие.
export const logout = (reason = 'manual') => (dispatch) => {
  session.clear();
  dispatch(loggedOut(reason));
};

export const selectCurrentUser = (state) => state.auth.user;
export const selectRole = (state) => state.auth.user?.role ?? null;
export const selectLoginStatus = (state) => state.auth.status;
export const selectLoginError = (state) => state.auth.error;
export const selectLogoutReason = (state) => state.auth.logoutReason;
