import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { can, roleDescription, roleLabel } from '../../shared/auth/permissions';
import { MODULES } from '../../shared/auth/modules';

// Главная. Показываются ТОЛЬКО модули, доступные роли: недоступные не рисуются
// совсем (ни карточкой, ни пунктом меню), чтобы не раскрывать лишнего.
export default function DashboardPage() {
  const user = useSelector((state) => state.auth.user);
  const modules = MODULES.filter((m) => m.path !== '/' && (!m.permission || can(user.role, m.permission)));
  const seesPredictions = can(user.role, 'students:read');

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Welcome, {user.name.split(' ')[0]}</h1>
          <p className="muted">
            You are signed in as <strong>{roleLabel(user.role)}</strong>. {roleDescription(user.role)}.
          </p>
        </div>
      </header>

      {seesPredictions && (
        <p className="notice notice--info">
          Risk scores are screening signals that help decide whom to contact first. They are not a diagnosis and must be
          interpreted by a qualified counselor.
        </p>
      )}

      <div className="modules">
        {modules.map((m) => (
          <Link key={m.path} to={m.path} className="module card" data-testid={`module-${m.label}`}>
            <h2>{m.label}</h2>
            <p className="muted">{m.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
