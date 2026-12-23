import { describe, expect, it } from 'vitest';
import access from './access.cjs';

// Серверная проверка доступа (вторая линия защиты): даже если обойти
// интерфейс и отправить запрос напрямую (curl, Postman), API ответит 401/403.
const users = { 1: { id: 1, role: 'admin' }, 2: { id: 2, role: 'counselor' }, 3: { id: 3, role: 'student', studentId: 1 } };
const findUser = (id) => users[id];
const call = (method, path, userId) =>
  access.checkAccess({ method, path, authorization: userId ? `Bearer mock-token-${userId}` : undefined }, findUser).status;

describe('API access rules (mock-api/access.cjs)', () => {
  it('401 without a token or with an unknown token', () => {
    expect(call('GET', '/students')).toBe(401);
    expect(call('GET', '/me/checkins', 42)).toBe(401);
  });

  it.each([
    ['student', 3, 'GET', '/me/checkins', 200],
    ['student', 3, 'POST', '/me/checkins', 200],
    ['student', 3, 'PATCH', '/me/consent', 200],
    ['student', 3, 'GET', '/students', 403],
    ['student', 3, 'GET', '/students/2', 403],
    ['student', 3, 'GET', '/signals', 403],
    ['student', 3, 'GET', '/predictions', 403],
    ['student', 3, 'GET', '/models', 403],
    ['counselor', 2, 'GET', '/students', 200],
    ['counselor', 2, 'GET', '/signals', 200],
    ['counselor', 2, 'PATCH', '/students/5', 200],
    ['counselor', 2, 'DELETE', '/students/5', 403],
    ['counselor', 2, 'GET', '/users', 403],
    ['counselor', 2, 'GET', '/me/checkins', 403],
    ['admin', 1, 'DELETE', '/students/5', 200],
    ['admin', 1, 'PATCH', '/users/2', 200],
    ['admin', 1, 'GET', '/me/checkins', 403],
  ])('%s: %s %s %s -> %i', (_role, id, method, path, expected) => {
    expect(call(method, path, id)).toBe(expected);
  });

  it('denies endpoints that have no rule (deny by default)', () => {
    expect(call('GET', '/checkins', 3)).toBe(403); // сырые самоотчёты всех студентов
    expect(call('POST', '/students', 1)).toBe(403);
    expect(call('DELETE', '/users/2', 1)).toBe(403);
    expect(call('PATCH', '/predictions/1', 1)).toBe(403); // прогнозы модели нельзя править вручную
  });
});
