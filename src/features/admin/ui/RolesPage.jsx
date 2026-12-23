import { can, PERMISSIONS, permissionLabel, ROLES, roleDescription, roleLabel } from '../../../shared/auth/permissions';
import { MODULES } from '../../../shared/auth/modules';

// /admin/roles — матрица прав строится из того же permissions.json,
// который используют маршруты и тестовый API, поэтому документация не устаревает.
export default function RolesPage() {
  return (
    <div className="stack">
      <section className="card">
        <h2>Permission matrix</h2>
        <table className="table table--matrix">
          <thead>
            <tr>
              <th>Permission</th>
              {ROLES.map((role) => (
                <th key={role}>{roleLabel(role)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((permission) => (
              <tr key={permission}>
                <td>
                  <code>{permission}</code>
                  <div className="muted small">{permissionLabel(permission)}</div>
                </td>
                {ROLES.map((role) => (
                  <td key={role} className={can(role, permission) ? 'yes' : 'no'}>
                    {can(role, permission) ? '✓' : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Modules and required permissions</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Route</th>
              <th>Module</th>
              <th>Required permission</th>
            </tr>
          </thead>
          <tbody>
            {MODULES.map((m) => (
              <tr key={m.path}>
                <td><code>{m.path === '/' ? '/' : `${m.path}/*`}</code></td>
                <td>{m.label}</td>
                <td>{m.permission ? <code>{m.permission}</code> : 'signed in'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Roles</h2>
        <ul>
          {ROLES.map((role) => (
            <li key={role}>
              <strong>{roleLabel(role)}</strong> — {roleDescription(role)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
