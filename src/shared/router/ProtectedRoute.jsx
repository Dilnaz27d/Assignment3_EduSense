import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { can } from '../auth/permissions';
import { ForbiddenPage } from '../ui/ForbiddenPage';

// ЗАЩИЩЁННЫЙ МАРШРУТ НА УРОВНЕ КОМПОНЕНТА (protected route component).
//
// Дополняет проверку в loader: реагирует на изменения в Redux без перехода
// (например, выход из системы или 401 от API) и защищает маршруты без loader.
//   <ProtectedRoute />                          — только вошедшие пользователи
//   <ProtectedRoute permission="users:manage" /> — плюс нужное право
export function ProtectedRoute({ permission, children }) {
  const user = useSelector((state) => state.auth.user);
  const logoutReason = useSelector((state) => state.auth.logoutReason);
  const location = useLocation();

  if (!user) {
    // После явного выхода — чистая страница входа. Иначе (гость или истёкшая
    // сессия) запоминаем адрес, чтобы после входа вернуть пользователя туда же.
    if (logoutReason === 'manual') return <Navigate to="/login" replace />;
    const from = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?from=${from}`} replace />;
  }
  if (permission && !can(user.role, permission)) {
    return <ForbiddenPage permission={permission} />;
  }
  return children ?? <Outlet />;
}
