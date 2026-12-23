import { useSelector } from 'react-redux';
import { permissionLabel, permissionsOf, roleDescription, roleLabel } from '../../../shared/auth/permissions';
import { selectCurrentUser } from '../model/authSlice';

export default function ProfilePage() {
  const user = useSelector(selectCurrentUser);

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>{user.name}</h1>
          <p className="muted">{user.email}</p>
        </div>
      </header>
      <section className="card">
        <h2>Role: {roleLabel(user.role)}</h2>
        <p className="muted">{roleDescription(user.role)}</p>
        <h3>Your permissions</h3>
        <ul className="perm-list">
          {permissionsOf(user.role).map((p) => (
            <li key={p}>
              <code>{p}</code> — {permissionLabel(p)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
