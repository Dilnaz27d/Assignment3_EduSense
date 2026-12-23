// Модули приложения и права, которые нужны для доступа к ним.
// Используется боковым меню, дашбордом и страницей «Roles & permissions».
// Те же права проверяют loader'ы маршрутов (src/app/router.jsx).
export const MODULES = [
  { path: '/', label: 'Dashboard', permission: null, description: 'Overview of the modules available to you' },
  { path: '/students', label: 'Risk monitoring', permission: 'students:read', description: 'Students, multimodal signals and model predictions' },
  { path: '/model', label: 'Model', permission: 'model:read', description: 'Model versions, metrics and feature importance' },
  { path: '/reports', label: 'Analytics', permission: 'reports:read', description: 'Aggregated, de-identified statistics (lazy-loaded)' },
  { path: '/admin', label: 'Administration', permission: 'users:manage', description: 'User roles and permission matrix (lazy-loaded)' },
  { path: '/wellbeing', label: 'My well-being', permission: 'wellbeing:self', description: 'Your weekly check-ins and consent settings' },
  { path: '/profile', label: 'Profile', permission: 'profile:view', description: 'Your account and permissions' },
];
