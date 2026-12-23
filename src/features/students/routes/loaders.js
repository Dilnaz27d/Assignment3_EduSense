import { data } from 'react-router-dom';
import { dispatchWithAbort, requireAccess } from '../../../shared/router/guards';
import { fetchPredictions, fetchSignals, fetchStudent, fetchStudents } from '../model/studentsSlice';
import { readStudentQuery } from '../model/query';

// LOADER'Ы — точка, где маршрутизация соединяется с асинхронной обработкой данных.
// Каждый loader: 1) проверяет доступ, 2) запускает thunk, 3) связывает его
// отмену с навигацией (dispatchWithAbort).

// /students?q=...&faculty=...  — список.
// Ждём ответ, поэтому во время загрузки на экране остаются прежние данные
// (без «мигания»), а глобальная полоса прогресса показывает загрузку.
// Ошибка API не роняет страницу: она хранится в Redux и показывается в списке.
export const studentsListLoader = (store) => async ({ request }) => {
  requireAccess(store, request, 'students:read');
  const query = readStudentQuery(new URL(request.url).searchParams);
  await dispatchWithAbort(store, request, fetchStudents, query);
  return null;
};

// /students/:studentId — общий layout карточки студента (блокирующая загрузка).
// Нет такого студента -> 404, его покажет errorElement.
export const studentLoader = (store) => async ({ request, params }) => {
  requireAccess(store, request, 'students:read');
  const id = Number(params.studentId);
  if (!Number.isInteger(id) || id <= 0) {
    throw data({ message: `Invalid student id "${params.studentId}".` }, { status: 404 });
  }
  const result = await dispatchWithAbort(store, request, fetchStudent, id);
  const status = result.payload?.status;
  if (status === 404) throw data({ message: `Student #${id} does not exist.` }, { status: 404 });
  return null;
};

// /students/:studentId/signals и /predictions — НЕблокирующая загрузка: страница
// открывается сразу и сама показывает состояние loading / error / success из Redux.
export const signalsLoader = (store) => ({ request, params }) => {
  requireAccess(store, request, 'students:read');
  store.dispatch(fetchSignals(Number(params.studentId)));
  return null;
};

export const predictionsLoader = (store) => ({ request, params }) => {
  requireAccess(store, request, 'students:read');
  store.dispatch(fetchPredictions(Number(params.studentId)));
  return null;
};
