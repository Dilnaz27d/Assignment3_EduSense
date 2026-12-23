import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { ForbiddenPage } from '../ui/ForbiddenPage';
import { NotFoundPage } from '../ui/NotFoundPage';

// errorElement маршрутов: показывает ответы, которые бросили loader'ы
// (403 — нет прав, 404 — запись не найдена) и неожиданные ошибки.
export function RouteError() {
  const error = useRouteError();

  if (isRouteErrorResponse(error)) {
    if (error.status === 403) return <ForbiddenPage permission={error.data?.permission} />;
    if (error.status === 404) return <NotFoundPage message={error.data?.message} />;
  }

  return (
    <div className="page">
      <div className="notice notice--error">
        <h1>Something went wrong</h1>
        <p>{error?.message ?? error?.statusText ?? 'Unexpected error'}</p>
        <Link to="/">Go to the dashboard</Link>
      </div>
    </div>
  );
}
