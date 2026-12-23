import { Suspense } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, Outlet } from 'react-router-dom';
import { can, roleLabel } from '../../shared/auth/permissions';
import { MODULES } from '../../shared/auth/modules';
import { logout } from '../../features/auth';
import { Loader } from '../../shared/ui';

// Общий layout всех защищённых страниц: боковое меню + шапка.
// В меню показываются ТОЛЬКО модули, на которые у роли есть право.
export default function AppLayout() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const visible = MODULES.filter((m) => !m.permission || can(user.role, m.permission));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">EduSense</div>
        <nav aria-label="Main">
          {visible.map((m) => (
            <NavLink key={m.path} to={m.path} end={m.path === '/'} className="sidebar__link">
              {m.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="shell__main">
        <header className="topbar">
          <span className={`role-badge role-badge--${user.role}`}>{roleLabel(user.role)}</span>
          <span className="topbar__user">{user.name}</span>
          <button type="button" className="btn" onClick={() => dispatch(logout())}>
            Log out
          </button>
        </header>
        <main className="content">
          {/* Suspense — для lazy-страниц (Reports, Administration) */}
          <Suspense fallback={<Loader />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="app-footer">
          Demo built on synthetic data. Model outputs are screening signals, not a medical diagnosis.
        </footer>
      </div>
    </div>
  );
}
