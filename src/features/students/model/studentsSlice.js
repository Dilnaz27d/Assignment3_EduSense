import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { studentsApi } from '../api/studentsApi';
import { toRejectValue } from '../../../shared/api/httpClient';
import { loggedOut } from '../../auth/model/authSlice';
import { queryKey, toApiParams } from './query';

const CACHE_MS = 30_000; // результат списка считается свежим 30 секунд

// ---------- Асинхронные действия (createAsyncThunk) ----------
// Каждый thunk автоматически отправляет pending -> fulfilled | rejected.
// signal от RTK передаётся в fetch: при thunk.abort() HTTP-запрос прерывается.

export const fetchStudents = createAsyncThunk(
  'students/fetchList',
  async (query, { signal, rejectWithValue }) => {
    try {
      const { data, total } = await studentsApi.list(toApiParams(query), signal);
      return { items: data, total };
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  {
    // Защита от лишних запросов: свежий ответ (моложе 30 с) уже есть в кэше.
    // Одинаковые запросы «в полёте» объединяет dispatchWithAbort (shared/router/guards.js).
    condition: (query, { getState }) => {
      const entry = getState().students.lists[queryKey(query)];
      return !(entry?.status === 'succeeded' && Date.now() - entry.fetchedAt < CACHE_MS);
    },
  },
);

export const fetchStudent = createAsyncThunk(
  'students/fetchOne',
  async (id, { signal, rejectWithValue }) => {
    try {
      return (await studentsApi.get(id, signal)).data;
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  {
    // Если студент уже пришёл в составе списка, второй запрос не нужен.
    condition: (id, { getState }) => !getState().students.entities[id],
  },
);

// Сигналы и прогнозы студента — одна фабрика для двух видов данных
const createDetailThunk = (type, apiCall, key) =>
  createAsyncThunk(
    type,
    async (studentId, { signal, rejectWithValue }) => {
      try {
        return (await apiCall(studentId, signal)).data;
      } catch (error) {
        return toRejectValue(error, rejectWithValue);
      }
    },
    {
      condition: (studentId, { getState }) => {
        const entry = getState().students[key][studentId];
        return !(entry?.status === 'loading' || entry?.status === 'succeeded');
      },
    },
  );

export const fetchSignals = createDetailThunk('students/fetchSignals', studentsApi.signals, 'signals');
export const fetchPredictions = createDetailThunk('students/fetchPredictions', studentsApi.predictions, 'predictions');

// Статус сопровождения: No action → Monitoring → Contacted → Referred
export const updateCaseStatus = createAsyncThunk('students/updateCaseStatus', async ({ id, caseStatus }, { rejectWithValue }) => {
  try {
    return (await studentsApi.update(id, { caseStatus })).data;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

export const deleteStudent = createAsyncThunk('students/delete', async (id, { rejectWithValue }) => {
  try {
    await studentsApi.remove(id);
    return id;
  } catch (error) {
    return toRejectValue(error, rejectWithValue);
  }
});

// ---------- Состояние ----------
//
// lists — результаты поиска ПО КЛЮЧУ запроса (фильтры из URL).
// Ответ всегда записывается под ключ своего запроса, а экран читает запись
// для текущего URL. Поэтому «опоздавший» ответ на старый запрос не может
// перезаписать результаты нового (защита от race condition).
const keyOf = (action) => (action.type.startsWith('students/fetchSignals') ? 'signals' : 'predictions');

const initialState = {
  lists: {}, // { [key]: { status, items, total, error, requestId, fetchedAt } }
  entities: {}, // { [id]: student }
  details: {}, // { [id]: { status, error } }
  signals: {}, // { [studentId]: { status, items, error } }
  predictions: {}, // { [studentId]: { status, items, error } }
  mutation: { status: 'idle', error: null },
};

const studentsSlice = createSlice({
  name: 'students',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      // --- список ---
      .addCase(fetchStudents.pending, (state, action) => {
        const key = queryKey(action.meta.arg);
        const previous = state.lists[key];
        state.lists[key] = {
          items: previous?.items ?? [],
          total: previous?.total ?? 0,
          fetchedAt: previous?.fetchedAt ?? 0,
          status: 'loading',
          error: null,
          requestId: action.meta.requestId,
        };
      })
      .addCase(fetchStudents.fulfilled, (state, action) => {
        const entry = state.lists[queryKey(action.meta.arg)];
        if (!entry || entry.requestId !== action.meta.requestId) return; // устаревший ответ
        Object.assign(entry, {
          status: 'succeeded',
          items: action.payload.items,
          total: action.payload.total,
          fetchedAt: Date.now(),
        });
        action.payload.items.forEach((student) => {
          state.entities[student.id] = student;
        });
      })
      .addCase(fetchStudents.rejected, (state, action) => {
        if (action.meta.condition) return; // запрос не отправлялся (кэш или дубль)
        const entry = state.lists[queryKey(action.meta.arg)];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        if (action.meta.aborted) {
          entry.status = 'idle'; // отменён: при следующем заходе загрузим заново
        } else {
          entry.status = 'failed';
          entry.error = action.payload ?? { status: 0, message: action.error.message };
        }
      })

      // --- один студент ---
      .addCase(fetchStudent.pending, (state, action) => {
        state.details[action.meta.arg] = { status: 'loading', error: null };
      })
      .addCase(fetchStudent.fulfilled, (state, action) => {
        state.entities[action.payload.id] = action.payload;
        state.details[action.meta.arg] = { status: 'succeeded', error: null };
      })
      .addCase(fetchStudent.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.details[action.meta.arg] = action.meta.aborted
          ? { status: 'idle', error: null }
          : { status: 'failed', error: action.payload ?? { status: 0, message: action.error.message } };
      })

      // --- изменение и удаление ---
      .addCase(updateCaseStatus.pending, (state) => {
        state.mutation = { status: 'loading', error: null };
      })
      .addCase(updateCaseStatus.fulfilled, (state, action) => {
        state.mutation = { status: 'succeeded', error: null };
        const student = action.payload;
        state.entities[student.id] = student;
        // Обновить студента во всех закэшированных списках
        Object.values(state.lists).forEach((list) => {
          list.items = list.items.map((s) => (s.id === student.id ? student : s));
        });
      })
      .addCase(deleteStudent.pending, (state) => {
        state.mutation = { status: 'loading', error: null };
      })
      .addCase(deleteStudent.fulfilled, (state, action) => {
        state.mutation = { status: 'succeeded', error: null };
        delete state.entities[action.payload];
        delete state.signals[action.payload];
        delete state.predictions[action.payload];
        state.lists = {}; // количество и страницы изменились — кэш списков сбрасывается
      })
      // Выход из системы: данные прошлого пользователя не сохраняются.
      .addCase(loggedOut, () => initialState)

      // --- сигналы и прогнозы студента (общая обработка для двух thunk'ов) ---
      .addMatcher(
        isAnyOf(fetchSignals.pending, fetchPredictions.pending),
        (state, action) => {
          state[keyOf(action)][action.meta.arg] = { status: 'loading', items: [], error: null };
        },
      )
      .addMatcher(
        isAnyOf(fetchSignals.fulfilled, fetchPredictions.fulfilled),
        (state, action) => {
          state[keyOf(action)][action.meta.arg] = { status: 'succeeded', items: action.payload, error: null };
        },
      )
      .addMatcher(
        isAnyOf(fetchSignals.rejected, fetchPredictions.rejected),
        (state, action) => {
          if (action.meta.condition) return;
          state[keyOf(action)][action.meta.arg] = action.meta.aborted
            ? { status: 'idle', items: [], error: null }
            : { status: 'failed', items: [], error: action.payload ?? { status: 0, message: action.error.message } };
        },
      )

      // Ошибка изменения или удаления (например, 403 от сервера)
      .addMatcher(
        isAnyOf(updateCaseStatus.rejected, deleteStudent.rejected),
        (state, action) => {
          state.mutation = { status: 'failed', error: action.payload ?? { status: 0, message: action.error.message } };
        },
      );
  },
});

export default studentsSlice;

// ---------- Селекторы ----------
export const selectStudentList = (state, key) => state.students.lists[key];
export const selectStudent = (state, id) => state.students.entities[id];
export const selectStudentDetails = (state, id) => state.students.details[id];
export const selectSignals = (state, id) => state.students.signals[id];
export const selectPredictions = (state, id) => state.students.predictions[id];
export const selectStudentMutation = (state) => state.students.mutation;
