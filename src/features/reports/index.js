// Публичный API lazy-модуля «Отчёты». Импортируется ТОЛЬКО динамически
// (import('...')), поэтому Vite выносит его в отдельный файл.
import { dispatchWithAbort } from '../../shared/router/guards';
import { fetchReport } from './model/reportsSlice';

export { default as ReportsPage } from './ui/ReportsPage';

export async function loadReport(store, request) {
  await dispatchWithAbort(store, request, fetchReport);
  return null;
}
