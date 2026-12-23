import { NavLink, Outlet } from 'react-router-dom';

// /admin — общий layout раздела администрирования с вложенными маршрутами.
export default function AdminLayout() {
  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Administration</h1>
          <p className="muted">Available only to the Administrator role · lazy-loaded module</p>
        </div>
      </header>
      <nav className="tabs" aria-label="Administration sections">
        <NavLink to="users" className="tab">
          Users
        </NavLink>
        <NavLink to="roles" className="tab">
          Roles &amp; permissions
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
