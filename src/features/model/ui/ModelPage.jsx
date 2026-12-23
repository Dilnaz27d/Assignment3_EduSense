import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Link, Outlet, useLocation, useParams, useRevalidator, useSearchParams } from 'react-router-dom';
import { Badge, ErrorMessage, Loader } from '../../../shared/ui';
import { selectModels } from '../model/modelSlice';

// /model — список версий слева, выбранная версия справа (вложенный маршрут
// :version рендерится в <Outlet />). Фильтр по статусу — в query string.
export default function ModelPage() {
  const { items, status, error } = useSelector(selectModels);
  const [searchParams, setSearchParams] = useSearchParams();
  const { version } = useParams();
  const location = useLocation();
  const revalidator = useRevalidator();

  const filter = searchParams.get('status') ?? 'all';
  const visible = useMemo(() => items.filter((m) => filter === 'all' || m.status === filter), [items, filter]);

  const setFilter = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status');
    else next.set('status', value);
    setSearchParams(next, { replace: true });
  };

  if (status === 'failed') return <div className="page"><ErrorMessage error={error} onRetry={() => revalidator.revalidate()} /></div>;
  if (status !== 'succeeded') return <Loader text="Loading model registry..." />;

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Model</h1>
          <p className="muted">Neural network versions used to estimate the risk of depressive-state signs. Metrics are illustrative (synthetic data).</p>
        </div>
      </header>

      <section className="toolbar">
        <select className="input" aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All versions</option>
          <option value="production">Production</option>
          <option value="archived">Archived</option>
        </select>
      </section>

      <div className="split">
        <ul className="list card">
          {visible.map((m) => (
            <li key={m.id}>
              {/* Ссылка сохраняет текущий фильтр (location.search) */}
              <Link className={`list__item${version === m.version ? ' is-active' : ''}`} to={`/model/${m.version}${location.search}`}>
                <span>
                  <strong>{m.version}</strong> {m.status === 'production' && <Badge tone="green">production</Badge>}
                </span>
                <span className="muted small">{m.name}</span>
              </Link>
            </li>
          ))}
          {visible.length === 0 && <li className="muted list__empty">Nothing found</li>}
        </ul>
        <div className="split__detail">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
