// Проверка прав на стороне «сервера» (тестового API).
//
// Фронтенд скрывает недоступные страницы и кнопки, но это только удобство.
// Настоящая защита — здесь: каждый запрос к API проверяется по той же матрице
// прав (src/shared/auth/permissions.json). Роль берётся из базы по токену,
// а не из браузера, поэтому подменить роль в localStorage не поможет.

const matrix = require('../src/shared/auth/permissions.json');

// Какое право нужно для каждого запроса. Всё, чего нет в списке, запрещено.
const API_RULES = [
  { methods: ['GET'], pattern: /^\/students(\/\d+)?$/, permission: 'students:read' },
  { methods: ['GET'], pattern: /^\/signals$/, permission: 'students:read' },
  { methods: ['GET'], pattern: /^\/predictions$/, permission: 'students:read' },
  { methods: ['PATCH'], pattern: /^\/students\/\d+$/, permission: 'students:write' },
  { methods: ['DELETE'], pattern: /^\/students\/\d+$/, permission: 'students:delete' },
  { methods: ['GET'], pattern: /^\/models(\/[\w.-]+)?$/, permission: 'model:read' },
  { methods: ['GET'], pattern: /^\/users$/, permission: 'users:manage' },
  { methods: ['PATCH'], pattern: /^\/users\/\d+$/, permission: 'users:manage' },
  // «Свои» данные студента: studentId берётся из токена на сервере, а не из запроса
  { methods: ['GET', 'POST'], pattern: /^\/me\/checkins$/, permission: 'wellbeing:self' },
  { methods: ['GET', 'PATCH'], pattern: /^\/me\/consent$/, permission: 'wellbeing:self' },
];

function can(role, permission) {
  return Boolean(matrix.roles[role]?.permissions.includes(permission));
}

function findRule(method, path) {
  return API_RULES.find((rule) => rule.methods.includes(method) && rule.pattern.test(path));
}

// Токен тестового API выглядит как "mock-token-<id пользователя>".
function userIdFromAuthHeader(header) {
  const match = /^Bearer mock-token-(\d+)$/.exec(header ?? '');
  return match ? Number(match[1]) : null;
}

// Возвращает { status: 200 } если доступ разрешён, иначе 401 или 403 с текстом.
function checkAccess({ method, path, authorization }, findUserById) {
  const userId = userIdFromAuthHeader(authorization);
  const user = userId === null ? null : findUserById(userId);
  if (!user) {
    return { status: 401, message: 'Authentication required' };
  }

  const rule = findRule(method, path);
  if (!rule) {
    return { status: 403, message: `${method} ${path} is not allowed` };
  }
  if (!can(user.role, rule.permission)) {
    return { status: 403, message: `Role "${user.role}" does not have permission "${rule.permission}"` };
  }
  return { status: 200, user };
}

module.exports = { API_RULES, can, findRule, checkAccess, userIdFromAuthHeader };
