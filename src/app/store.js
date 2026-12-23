import { configureStore, createListenerMiddleware, isRejectedWithValue } from '@reduxjs/toolkit';
import { rootReducer } from './rootReducer';
import { logout } from '../features/auth/model/authSlice';

// Слушатель: если ЛЮБОЙ запрос вернул 401 (токен недействителен),
// пользователь выходит из системы, а ProtectedRoute отправит его на /login.
function createAuthListener() {
  const listener = createListenerMiddleware();
  listener.startListening({
    predicate: (action) => isRejectedWithValue(action) && action.payload?.status === 401 && action.type !== 'auth/login/rejected',
    effect: (_, api) => {
      api.dispatch(logout('expired'));
    },
  });
  return listener;
}

// Фабрика нужна для тестов: каждый тест получает свой чистый store.
export function makeStore(preloadedState) {
  const authListener = createAuthListener();
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().prepend(authListener.middleware),
  });
}
