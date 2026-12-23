import matrix from './permissions.json';

// Матрица ролей и прав — ОДИН источник правды для фронтенда и тестового API
// (mock-api/access.cjs читает тот же JSON-файл).

export const ROLES = Object.keys(matrix.roles); // ['admin', 'manager', 'user']
export const PERMISSIONS = Object.keys(matrix.permissions);

export function can(role, permission) {
  return Boolean(matrix.roles[role]?.permissions.includes(permission));
}

export const roleLabel = (role) => matrix.roles[role]?.label ?? role;
export const roleDescription = (role) => matrix.roles[role]?.description ?? '';
export const permissionsOf = (role) => matrix.roles[role]?.permissions ?? [];
export const permissionLabel = (permission) => matrix.permissions[permission] ?? permission;
