import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { permissionLabel, roleLabel } from '../auth/permissions';

// Страница «Нет доступа» (HTTP 403).
export function ForbiddenPage({ permission }) {
  const role = useSelector((state) => state.auth.user?.role);

  return (
    <div className="page" data-testid="forbidden-page">
      <div className="notice notice--forbidden">
        <p className="notice__code">403</p>
        <h1>Access denied</h1>
        <p>
          Your role <strong>{roleLabel(role)}</strong> does not have access to this page.
        </p>
        {permission && (
          <p className="muted">
            Required permission: <code>{permission}</code> — {permissionLabel(permission)}
          </p>
        )}
        <Link className="btn btn--primary" to="/">
          Back to the dashboard
        </Link>
      </div>
    </div>
  );
}
