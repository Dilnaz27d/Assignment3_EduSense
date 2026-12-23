import { NavLink, Outlet } from 'react-router-dom';

// /wellbeing — раздел студента: история, новая запись, согласие (вложенные маршруты).
export default function WellbeingLayout() {
  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>My well-being</h1>
          <p className="muted">A short weekly check-in about yourself. Only you and, with your consent, the university counselor see it.</p>
        </div>
      </header>
      <nav className="tabs" aria-label="Well-being sections">
        <NavLink end to="." className="tab">
          My check-ins
        </NavLink>
        <NavLink to="check-in" className="tab">
          New check-in
        </NavLink>
        <NavLink to="consent" className="tab">
          Consent
        </NavLink>
      </nav>
      <Outlet />
      <aside className="notice notice--info support">
        <strong>Feeling overwhelmed?</strong> You can always talk to the university psychological service. This app does not
        make diagnoses.
      </aside>
    </div>
  );
}
