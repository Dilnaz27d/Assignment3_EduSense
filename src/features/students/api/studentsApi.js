import { request } from '../../../shared/api/httpClient';

// Доступ к данным: только REST-вызовы. signal позволяет отменить запрос.
export const studentsApi = {
  list: (params, signal) => request('/students', { params, signal }),
  get: (id, signal) => request(`/students/${id}`, { signal }),
  // Мультимодальные сигналы по неделям: LMS, учёба, опрос, тональность текста
  signals: (studentId, signal) => request('/signals', { params: { studentId, _sort: 'week' }, signal }),
  // История прогнозов модели по неделям
  predictions: (studentId, signal) => request('/predictions', { params: { studentId, _sort: 'week' }, signal }),
  update: (id, changes) => request(`/students/${id}`, { method: 'PATCH', body: changes }),
  remove: (id) => request(`/students/${id}`, { method: 'DELETE' }),
};
