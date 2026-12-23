// Публичный API модуля «Мониторинг риска».
export { default as studentsSlice } from './model/studentsSlice';
export * from './model/studentsSlice';
export { readStudentQuery, queryKey } from './model/query';
export { studentsListLoader, studentLoader, signalsLoader, predictionsLoader } from './routes/loaders';
export { default as StudentsPage } from './ui/StudentsPage';
export { default as StudentLayout } from './ui/StudentLayout';
export { default as StudentOverview } from './ui/StudentOverview';
export { default as StudentSignals } from './ui/StudentSignals';
export { default as StudentPredictions } from './ui/StudentPredictions';
