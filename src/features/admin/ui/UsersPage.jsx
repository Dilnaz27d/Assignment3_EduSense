import { useDispatch, useSelector } from 'react-redux';
import { useRevalidator } from 'react-router-dom';
import { ErrorMessage, Loader } from '../../../shared/ui';
import { ROLES, roleLabel } from '../../../shared/auth/permissions';
import { changeUserRole, selectAdmin } from '../model/adminSlice';

// /admin/users — список пользователей и смена роли (PATCH /users/:id).
export default function UsersPage() {
  const { users, status, error, savingId, saveError } = useSelector(selectAdmin);
  const currentUserId = useSelector((state) => state.auth.user?.id);
  const dispatch = useDispatch();
  const revalidator = useRevalidator();

  if (status === 'failed') return <ErrorMessage error={error} onRetry={() => revalidator.revalidate()} />;
  if (status !== 'succeeded') return <Loader text="Loading users..." />;

  return (
    <div className="card">
      {saveError && <ErrorMessage error={saveError} />}
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>
                <select
                  className="input"
                  aria-label={`Role of ${user.name}`}
                  value={user.role}
                  // Свою роль менять нельзя, чтобы не потерять доступ к админке
                  disabled={user.id === currentUserId || savingId === user.id}
                  onChange={(e) => dispatch(changeUserRole({ id: user.id, role: e.target.value }))}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </select>
                {user.id === currentUserId && <span className="muted small"> (you)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
