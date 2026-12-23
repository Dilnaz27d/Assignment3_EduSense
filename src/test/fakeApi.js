import { vi } from 'vitest';
import access from '../../mock-api/access.cjs';
import { session } from '../shared/auth/session';

// Поддельный сервер для автотестов: вместо сети fetch отвечает из фикстур,
// но проверяет права ТЕМИ ЖЕ правилами, что и настоящий mock-api (access.cjs).

export const USERS = [
  { id: 1, name: 'Aliya Admin', email: 'admin@edusense.kz', password: 'admin123', role: 'admin' },
  { id: 2, name: 'Saule Counselor', email: 'counselor@edusense.kz', password: 'counselor123', role: 'counselor' },
  { id: 3, name: 'Aruzhan Bekova', email: 'student@edusense.kz', password: 'student123', role: 'student', studentId: 1 },
];

const student = (id, name, riskLevel, riskScore, extra = {}) => ({
  id, name, email: `${name.split(' ')[0].toLowerCase()}@edusense.kz`, faculty: 'Data Science', year: 2, group: 'DS-2401',
  consent: true, riskScore, riskLevel, topFactors: ['Elevated PHQ-9 score (survey)'], caseStatus: 'Monitoring', lastWeek: 8, ...extra,
});
const STUDENTS = [
  student(1, 'Aruzhan Bekova', 'Low', 0.12, { caseStatus: 'No action' }),
  student(2, 'Bekzat Nurlanov', 'High', 0.91),
  student(3, 'Asel Omarova', 'Medium', 0.48),
];
const SIGNALS = [{ id: 1, studentId: 2, week: 8, lmsLogins: 3, onTimeRate: 40, attendance: 61, avgGrade: 58, sleepHours: 5, mood: 2, stress: 5, phq9: 18, sentiment: -0.6 }];
const PREDICTIONS = [{ id: 1, studentId: 2, week: 8, modelVersion: 'v2.0', score: 0.91, level: 'High', topFactors: ['Elevated PHQ-9 score (survey)'] }];
const MODELS = [
  { id: 3, version: 'v2.0', status: 'production', name: 'Late-fusion network', architecture: 'MLP + BiLSTM', modalities: ['Weekly survey'], trainedOn: 'synthetic', metrics: { auc: 0.86, f1: 0.7, precision: 0.68, recall: 0.73 }, featureImportance: [['PHQ-9 score', 0.26]] },
];

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export function installFakeApi() {
  const calls = [];
  const checkins = [
    { id: 1, studentId: 1, week: 1, mood: 4, sleepHours: 7, stress: 2, note: '' },
    { id: 2, studentId: 2, week: 1, mood: 2, sleepHours: 5, stress: 5, note: 'someone else' },
  ];
  const fetchMock = vi.fn(async (input, init = {}) => {
    const url = new URL(input);
    const method = init.method ?? 'GET';
    const authorization = init.headers?.Authorization;
    calls.push(`${method} ${url.pathname}${url.search}`);

    if (url.pathname === '/auth/login') {
      const { email, password } = JSON.parse(init.body);
      const user = USERS.find((u) => u.email === email && u.password === password);
      if (!user) return json(401, { message: 'Invalid email or password' });
      const { password: _p, ...safe } = user;
      return json(200, { token: `mock-token-${user.id}`, user: safe });
    }

    // Та же проверка доступа, что и на сервере
    const check = access.checkAccess({ method, path: url.pathname, authorization }, (id) => USERS.find((u) => u.id === id));
    if (check.status !== 200) return json(check.status, { message: check.message });
    const me = check.user;

    // «Свои» данные — студент определяется по токену, как на сервере
    if (url.pathname === '/me/checkins' && method === 'GET') return json(200, checkins.filter((c) => c.studentId === me.studentId));
    if (url.pathname === '/me/checkins' && method === 'POST') {
      const body = JSON.parse(init.body);
      const item = { ...body, id: checkins.length + 1, studentId: me.studentId, week: 2 };
      checkins.push(item);
      return json(201, item);
    }
    if (url.pathname === '/me/consent') return json(200, { consent: true });

    const [, resource, rawId] = url.pathname.split('/');
    if (resource === 'students' && rawId) {
      const found = STUDENTS.find((s) => s.id === Number(rawId));
      return found ? json(200, found) : json(404, {});
    }
    if (resource === 'students') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const risk = url.searchParams.get('riskLevel');
      const items = STUDENTS.filter((s) => (!q || s.name.toLowerCase().includes(q)) && (!risk || s.riskLevel === risk));
      return json(200, items, { 'X-Total-Count': String(items.length) });
    }
    if (resource === 'signals') return json(200, SIGNALS.filter((s) => !url.searchParams.get('studentId') || s.studentId === Number(url.searchParams.get('studentId'))));
    if (resource === 'predictions') return json(200, PREDICTIONS.filter((p) => p.studentId === Number(url.searchParams.get('studentId'))));
    if (resource === 'models') return json(200, MODELS);
    if (resource === 'users') return json(200, USERS.map(({ password: _p, ...u }) => u));
    return json(404, {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, calls, checkins };
}

// Сохранить «вход» пользователя (как после успешного логина) и вернуть preloadedState.
export function signInAs(role, { tamperRole } = {}) {
  if (!role) return undefined;
  const { password: _p, ...user } = USERS.find((u) => u.role === role);
  // tamperRole — имитация подмены роли в localStorage злоумышленником
  const shown = tamperRole ? { ...user, role: tamperRole } : user;
  session.save({ token: `mock-token-${user.id}`, user: shown });
  return { auth: { user: shown, status: 'idle', error: null, logoutReason: null } };
}
