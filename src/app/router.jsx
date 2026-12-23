import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import RootLayout from './layouts/RootLayout';
import AppLayout from './layouts/AppLayout';
import { ProtectedRoute } from '../shared/router/ProtectedRoute';
import { RouteError } from '../shared/router/RouteError';
import { requireAccess, withAccess } from '../shared/router/guards';
import { Loader } from '../shared/ui';
import { NotFoundPage } from '../shared/ui/NotFoundPage';
import { LoginPage, ProfilePage } from '../features/auth';
import DashboardPage from '../features/dashboard/DashboardPage';
import { ModelDetails, ModelHint, ModelPage, modelsLoader, modelVersionLoader } from '../features/model';
import {
  predictionsLoader, signalsLoader, StudentLayout, studentLoader, StudentOverview, StudentPredictions, StudentSignals,
  studentsListLoader, StudentsPage,
} from '../features/students';
import { CheckinForm, checkinAction, ConsentPage, MyCheckins, WellbeingLayout, wellbeingLoader } from '../features/wellbeing';

// ДЕРЕВО МАРШРУТОВ (схема — docs/ROUTING.md).
//
// /                            RootLayout (полоса загрузки, ScrollRestoration)
// ├── login                    LoginPage (публичная)
// └── (protected)              ProtectedRoute + AppLayout (меню, шапка)
//     ├── index                Dashboard
//     ├── profile              Profile                              profile:view
//     ├── students             StudentsPage, фильтры в URL          students:read
//     ├── students/:studentId  StudentLayout (вкладки)              students:read
//     │   ├── index            Overview
//     │   ├── signals          Signals (мультимодальные данные)
//     │   └── predictions      Predictions (история прогнозов)
//     ├── model                ModelPage (список + Outlet)          model:read
//     │   ├── index            подсказка «выберите версию»
//     │   └── :version         ModelDetails
//     ├── wellbeing            WellbeingLayout (вкладки)            wellbeing:self
//     │   ├── index            My check-ins
//     │   ├── check-in         форма (route action)
//     │   └── consent          согласие на обработку данных
//     ├── reports              LAZY Analytics                       reports:read
//     ├── admin                LAZY AdminLayout                     users:manage
//     │   ├── users            LAZY
//     │   └── roles            LAZY
//     └── *                    404
//
// LAZY-МОДУЛИ. Код загружается отдельным файлом и ТОЛЬКО после проверки права:
// loader сначала вызывает requireAccess, затем import(); компонент — React.lazy
// на тот же модуль (он уже в кэше браузера, поэтому рендер мгновенный).
// Примечание: первая версия использовала route.lazy, но замер показал, что
// роутер скачивал файл модуля параллельно с проверкой, даже для роли без доступа.
const importReports = () => import('../features/reports');
const importAdmin = () => import('../features/admin');
const lazyPage = (importer, name) => lazy(() => importer().then((m) => ({ default: m[name] })));
const ReportsPage = lazyPage(importReports, 'ReportsPage');
const AdminLayout = lazyPage(importAdmin, 'AdminLayout');
const UsersPage = lazyPage(importAdmin, 'UsersPage');
const RolesPage = lazyPage(importAdmin, 'RolesPage');

// store передаётся в фабрику, чтобы loader'ы могли проверять роль и
// запускать thunk'и. В тестах так же создаётся отдельный store.
export function createRoutes(store) {
  const guard = (permission) => withAccess(store, permission);

  return [
    {
      path: '/',
      element: <RootLayout />,
      errorElement: <RouteError />,
      hydrateFallbackElement: <Loader text="Starting EduSense..." />,
      children: [
        { path: 'login', element: <LoginPage /> },
        {
          id: 'protected',
          loader: guard(null), // только вход в систему
          element: (
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          ),
          children: [
            {
              // Безпутевой маршрут: ошибки (403/404) дочерних loader'ов
              // показываются ВНУТРИ AppLayout, меню остаётся на месте.
              errorElement: <RouteError />,
              children: [
                { index: true, element: <DashboardPage /> },
                { path: 'profile', loader: guard('profile:view'), element: <ProfilePage /> },
                {
                  path: 'students',
                  children: [
                    { index: true, loader: studentsListLoader(store), element: <StudentsPage /> },
                    {
                      path: ':studentId',
                      loader: studentLoader(store),
                      element: <StudentLayout />,
                      children: [
                        { index: true, element: <StudentOverview /> },
                        { path: 'signals', loader: signalsLoader(store), element: <StudentSignals /> },
                        { path: 'predictions', loader: predictionsLoader(store), element: <StudentPredictions /> },
                      ],
                    },
                  ],
                },
                {
                  path: 'model',
                  loader: modelsLoader(store),
                  element: <ModelPage />,
                  children: [
                    { index: true, element: <ModelHint /> },
                    { path: ':version', loader: modelVersionLoader(store), element: <ModelDetails /> },
                  ],
                },
                {
                  path: 'wellbeing',
                  loader: wellbeingLoader(store),
                  element: <WellbeingLayout />,
                  children: [
                    { index: true, element: <MyCheckins /> },
                    { path: 'check-in', action: checkinAction(store), element: <CheckinForm /> },
                    { path: 'consent', element: <ConsentPage /> },
                  ],
                },
                {
                  // LAZY: сначала право, потом загрузка кода и данных
                  path: 'reports',
                  loader: async ({ request }) => {
                    requireAccess(store, request, 'reports:read');
                    const { loadReport } = await importReports();
                    return loadReport(store, request);
                  },
                  element: <ReportsPage />,
                },
                {
                  path: 'admin',
                  loader: async ({ request }) => {
                    requireAccess(store, request, 'users:manage');
                    await importAdmin();
                    return null;
                  },
                  element: <AdminLayout />,
                  children: [
                    { index: true, element: <Navigate to="users" replace /> },
                    {
                      path: 'users',
                      loader: async ({ request }) => {
                        requireAccess(store, request, 'users:manage');
                        const { loadUsers } = await importAdmin();
                        return loadUsers(store, request);
                      },
                      element: <UsersPage />,
                    },
                    { path: 'roles', loader: guard('users:manage'), element: <RolesPage /> },
                  ],
                },
                { path: '*', element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ];
}

export const createAppRouter = (store) => createBrowserRouter(createRoutes(store));
