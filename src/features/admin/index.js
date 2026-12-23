// Публичный API lazy-модуля «Администрирование».
// Импортируется только динамически -> отдельный JS-чанк.
import { dispatchWithAbort } from '../../shared/router/guards';
import { fetchUsers } from './model/adminSlice';

export { default as AdminLayout } from './ui/AdminLayout';
export { default as UsersPage } from './ui/UsersPage';
export { default as RolesPage } from './ui/RolesPage';

export async function loadUsers(store, request) {
  await dispatchWithAbort(store, request, fetchUsers);
  return null;
}
