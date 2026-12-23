import { Link } from 'react-router-dom';

// Страница 404: неизвестный адрес или запись, которой нет в базе.
export function NotFoundPage({ message = 'This page does not exist.' }) {
  return (
    <div className="page" data-testid="not-found-page">
      <div className="notice">
        <p className="notice__code">404</p>
        <h1>Not found</h1>
        <p>{message}</p>
        <Link className="btn btn--primary" to="/">
          Back to the dashboard
        </Link>
      </div>
    </div>
  );
}
