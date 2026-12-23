import { useSelector } from 'react-redux';
import { can } from '../auth/permissions';

// Небольшой набор общих UI-компонентов.

export function Loader({ text = 'Loading...' }) {
  return (
    <div className="loader" role="status">
      <span className="loader__spinner" aria-hidden="true" />
      {text}
    </div>
  );
}

export function ErrorMessage({ error, onRetry }) {
  return (
    <div className="notice notice--error" role="alert">
      <p>
        <strong>{error?.status ? `Error ${error.status}` : 'Error'}:</strong> {error?.message ?? 'Request failed'}
      </p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// Показывает содержимое, только если у текущего пользователя есть право.
// Пример: <Can permission="students:delete"><button>Delete</button></Can>
export function Can({ permission, children, fallback = null }) {
  const role = useSelector((state) => state.auth.user?.role);
  return can(role, permission) ? children : fallback;
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" className="btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Previous
      </button>
      <span>
        Page {page} of {pageCount}
      </span>
      <button type="button" className="btn" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        Next →
      </button>
    </nav>
  );
}
