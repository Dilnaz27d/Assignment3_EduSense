import { session } from '../auth/session';

// Общий HTTP-сервис. Добавляет токен, понимает AbortSignal и превращает
// ответы с ошибкой в ApiError с HTTP-статусом (401, 403, 404, 500...).

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function buildUrl(path, params) {
  const url = new URL(path, BASE_URL);
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

export async function request(path, { method = 'GET', params, body, signal } = {}) {
  const token = session.load()?.token;
  let response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      signal, // позволяет отменить запрос (race conditions, уход со страницы)
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error; // отмену пробрасываем как есть
    throw new ApiError(0, 'Cannot reach the server. Is the API running (npm run api)?');
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      message = (await response.json()).message ?? message;
    } catch {
      // тело ответа не JSON
    }
    throw new ApiError(response.status, message);
  }

  const data = response.status === 204 ? null : await response.json();
  return { data, total: Number(response.headers.get('X-Total-Count') ?? 0) };
}

// Общая обработка ошибок для createAsyncThunk:
// ApiError -> rejectWithValue({ status, message }), чтобы reducer и UI
// знали HTTP-статус (401 — выйти из системы, 403 — нет прав, 404 — не найдено).
export function toRejectValue(error, rejectWithValue) {
  if (error.name === 'AbortError') throw error; // отменённый запрос RTK пометит как aborted
  return rejectWithValue({ status: error.status ?? 0, message: error.message });
}
