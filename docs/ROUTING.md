# Архитектура маршрутизации

![Схема маршрутов](routing-diagram.png)

Маршруты описаны в `src/app/router.jsx` через `createBrowserRouter` (React Router 7, data router). Функция `createRoutes(store)` получает Redux store, поэтому loader'ы могут проверять роль и запускать thunk'и. В тестах используется тот же список маршрутов с `createMemoryRouter`.

## Таблица маршрутов

| Адрес | Компонент | Право | Данные |
|---|---|---|---|
| `/login` | LoginPage | публичный | — |
| `/` | DashboardPage | вход | — |
| `/profile` | ProfilePage | `profile:view` | — |
| `/students` | StudentsPage | `students:read` | блокирующий loader, ключ кэша = фильтры из URL |
| `/students/:studentId` | StudentLayout → Overview | `students:read` | блокирующий; нет студента → 404 |
| `/students/:studentId/signals` | StudentSignals | `students:read` | **неблокирующий**: loading / error в самом компоненте |
| `/students/:studentId/predictions` | StudentPredictions | `students:read` | неблокирующий |
| `/model`, `/model/:version` | ModelPage + ModelDetails | `model:read` | один раз, кэш; нет версии → 404 |
| `/wellbeing` | WellbeingLayout → MyCheckins | `wellbeing:self` | два запроса параллельно (опросы + согласие) |
| `/wellbeing/check-in` | CheckinForm | `wellbeing:self` | **route action**: `<Form method="post">` → проверка → thunk → redirect |
| `/wellbeing/consent` | ConsentPage | `wellbeing:self` | — |
| `/reports` | ReportsPage (lazy) | `reports:read` | проверка → `import()` → 2 запроса параллельно |
| `/admin` → `/admin/users`, `/admin/roles` | AdminLayout (lazy) | `users:manage` | проверка → `import()` |
| `*` | NotFoundPage | вход | — |

## Вложенные маршруты и общие layout'ы

| Layout | Общая часть | В `<Outlet />` |
|---|---|---|
| `RootLayout` | полоса загрузки, `ScrollRestoration` | вход или защищённая часть |
| `AppLayout` | меню (только разрешённые модули), шапка с ролью, предупреждение «не диагноз» | все страницы |
| `StudentLayout` | имя, уровень риска, статус сопровождения, кнопка удаления (только админ), вкладки | Overview / Signals / Predictions |
| `ModelPage` | список версий модели | карточка версии `/model/:version` |
| `WellbeingLayout` | вкладки и блок поддержки | история / новая запись / согласие |
| `AdminLayout` | вкладки Users / Roles | таблица пользователей / матрица прав |

Между `AppLayout` и страницами стоит маршрут без пути с `errorElement`: ответы 403 и 404 показываются внутри приложения, меню остаётся.

## Query string и сохранение состояния

- `/students?q=ali&faculty=Data+Science&risk=High&case=Monitoring&sort=riskScore&order=desc&page=2`. `readStudentQuery()` заменяет некорректные значения значениями по умолчанию. По умолчанию список отсортирован по риску (сначала самые высокие).
- Поиск меняет URL с `replace: true`, фильтры — обычным переходом, поэтому «Назад» отменяет последний фильтр.
- Ссылка в карточку передаёт `state.from`: «Back to risk monitoring» возвращает к тем же фильтрам, в том числе после смены вкладки и после удаления данных.
- Гость с защищённого адреса попадает на `/login?from=…` и после входа возвращается туда же. Внешние адреса в `from` игнорируются (защита от open redirect).
- Истёк токен (401) → выход с пометкой «session has expired», адрес запоминается; явный выход → чистая страница входа.
- Возврат к уже открытому списку — из кэша Redux (30 с), без запроса.

## Lazy-модули

`reports` и `admin` импортируются только через `import()` и попадают в отдельные файлы (`reports-*.js` ≈ 4,6 КБ, `admin-*.js` ≈ 4,1 КБ). Их Redux-срезы подключаются через `slice.injectInto(rootReducer)`. Loader сначала проверяет право, потом вызывает `import()`; компонент подключён через `React.lazy`. Замер подтвердил, что у роли Student файл `reports-*.js` не скачивается (см. `MEASUREMENTS.md`).

## Обработка ошибок

| Источник | Обработка |
|---|---|
| нет входа | `redirect('/login?from=...')` |
| нет права | `throw data(..., {status: 403})` → `ForbiddenPage` |
| нет записи | `throw data(..., {status: 404})` → `NotFoundPage` |
| ошибка API в списке или вкладке | хранится в Redux, `ErrorMessage` с «Try again» |
| ошибка проверки формы опроса | action возвращает `errors`, форма показывает их у полей |
| 401 от любого запроса | listener middleware → `logout('expired')` → `/login` |
