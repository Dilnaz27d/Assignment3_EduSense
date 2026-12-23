import { describe, expect, it } from 'vitest';
import { can, PERMISSIONS, permissionsOf, ROLES } from './permissions';

// Спецификация ролей в виде теста: если кто-то изменит permissions.json,
// тест покажет, какие права изменились.
const EXPECTED = {
  admin: ['students:read', 'students:write', 'students:delete', 'model:read', 'reports:read', 'users:manage', 'profile:view'],
  counselor: ['students:read', 'students:write', 'model:read', 'reports:read', 'profile:view'],
  student: ['wellbeing:self', 'profile:view'],
};

describe('role and permission matrix', () => {
  it('has three roles: Administrator, Counselor (Manager), Student (Regular User)', () => {
    expect(ROLES).toEqual(['admin', 'counselor', 'student']);
  });

  it.each(ROLES)('role "%s" has exactly the specified permissions', (role) => {
    expect([...permissionsOf(role)].sort()).toEqual([...EXPECTED[role]].sort());
  });

  it('every permission used by a role is declared', () => {
    ROLES.forEach((role) => permissionsOf(role).forEach((p) => expect(PERMISSIONS).toContain(p)));
  });

  it('denies by default: unknown role or permission', () => {
    expect(can('guest', 'profile:view')).toBe(false);
    expect(can(undefined, 'profile:view')).toBe(false);
    expect(can('admin', 'unknown:permission')).toBe(false);
  });

  it('a student can never read other students or model outputs', () => {
    ['students:read', 'students:write', 'students:delete', 'model:read', 'reports:read'].forEach((p) =>
      expect(can('student', p)).toBe(false),
    );
  });

  it('only students have the self-service permission; only the admin can erase data', () => {
    expect(ROLES.filter((r) => can(r, 'wellbeing:self'))).toEqual(['student']);
    expect(ROLES.filter((r) => can(r, 'students:delete'))).toEqual(['admin']);
  });
});
