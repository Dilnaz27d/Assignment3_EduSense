import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request, toRejectValue } from '../../../shared/api/httpClient';
import { loggedOut } from '../../auth/model/authSlice';
import { rootReducer } from '../../../app/rootReducer';

const CACHE_MS = 60_000;

const LEVELS = ['High', 'Medium', 'Low'];
const mean = (rows, key) => (rows.length ? rows.reduce((sum, r) => sum + r[key], 0) / rows.length : 0);

// Строим АГРЕГИРОВАННУЮ статистику на клиенте: без имён, только группы.
function buildReport(students, signals) {
  const byFaculty = {};
  const byCase = {};
  students.forEach((s) => {
    const f = (byFaculty[s.faculty] ??= { faculty: s.faculty, total: 0, High: 0, Medium: 0, Low: 0 });
    f.total += 1;
    if (LEVELS.includes(s.riskLevel)) f[s.riskLevel] += 1;
    if (s.riskLevel === 'High') byCase[s.caseStatus] = (byCase[s.caseStatus] ?? 0) + 1;
  });

  // Средние сигналы последней недели по уровням риска — связь модальностей с прогнозом
  const levelOf = Object.fromEntries(students.map((s) => [s.id, s.riskLevel]));
  const signalsByLevel = LEVELS.map((level) => {
    const rows = signals.filter((row) => levelOf[row.studentId] === level);
    return {
      level,
      students: rows.length,
      phq9: mean(rows, 'phq9'),
      mood: mean(rows, 'mood'),
      sleepHours: mean(rows, 'sleepHours'),
      lmsLogins: mean(rows, 'lmsLogins'),
      sentiment: mean(rows, 'sentiment'),
    };
  });

  return {
    total: students.length,
    consented: students.filter((s) => s.consent).length,
    faculties: Object.values(byFaculty)
      .map((f) => ({ ...f, highShare: f.total ? f.High / f.total : 0 }))
      .sort((a, b) => b.highShare - a.highShare),
    highRiskCases: ['No action', 'Monitoring', 'Contacted', 'Referred'].map((status) => ({ status, count: byCase[status] ?? 0 })),
    signalsByLevel,
  };
}

export const fetchReport = createAsyncThunk(
  'reports/fetch',
  async (_, { signal, rejectWithValue }) => {
    try {
      // Два независимых запроса параллельно; signal отменяет оба
      const [students, signals] = await Promise.all([
        request('/students', { params: { _limit: 1000 }, signal }),
        request('/signals', { params: { week: 8 }, signal }),
      ]);
      return buildReport(students.data, signals.data);
    } catch (error) {
      return toRejectValue(error, rejectWithValue);
    }
  },
  {
    condition: (_, { getState }) => {
      const { status, fetchedAt } = reportsSlice.selectSlice(getState());
      return !(status === 'succeeded' && Date.now() - fetchedAt < CACHE_MS);
    },
  },
);

const initialState = { data: null, status: 'idle', error: null, fetchedAt: 0 };

// Срез внедряется в store только когда пользователь впервые открыл /reports.
const reportsSlice = createSlice({
  name: 'reports',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchReport.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchReport.fulfilled, (state, action) => {
        Object.assign(state, { status: 'succeeded', data: action.payload, fetchedAt: Date.now() });
      })
      .addCase(fetchReport.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.status = action.meta.aborted ? 'idle' : 'failed';
        state.error = action.meta.aborted ? null : (action.payload ?? { status: 0, message: action.error.message });
      })
      .addCase(loggedOut, () => initialState);
  },
}).injectInto(rootReducer);

export default reportsSlice;
export const selectReport = (state) => reportsSlice.selectSlice(state);
