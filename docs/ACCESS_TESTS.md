# Тестирование несанкционированного доступа

Проверка выполнялась двумя способами:

1. **Автотесты** (`npm test`) — 60 тестов в 4 файлах, все проходят.
2. **Сценарии в браузере** (Chrome через Playwright, production-сборка + json-server) — `scripts/measure_requests.py`, скриншоты в `docs/screenshots/`.

## Автотесты

| Файл | Тестов | Что проверяет |
|---|---:|---|
| `src/shared/auth/permissions.test.js` | 8 | матрица прав совпадает со спецификацией; deny by default; студент не имеет прав на чужие данные; только админ удаляет данные |
| `mock-api/access.test.js` | 19 | серверные правила: 401 без токена, 403 без права, `/me/*` только для роли Student, запрет запросов без правила |
| `src/app/routing.test.jsx` | 24 | меню и главная содержат только доступные модули; маршруты для гостя и трёх ролей; 403/404; route action опроса; подмена роли; истёкший токен |
| `src/features/students/model/studentsSlice.test.js` | 9 | loading/success/error, гонки ответов, отмена, кэш, объединение запросов |

Тесты маршрутизации запускают настоящее дерево маршрутов (`createRoutes`) в `createMemoryRouter`. Поддельный сервер (`src/test/fakeApi.js`) проверяет права **тем же модулем** `access.cjs`.

## Сценарии

| № | Кто | Попытка | Ожидание и результат | Где проверено |
|---|---|---|---|---|
| 1 | Гость | `/students?risk=High` | редирект на `/login?from=…`, 0 запросов; после входа — обратно к фильтру ✓ | тест, скриншот 01 |
| 2 | Гость | `/login?from=//evil.example.com` | после входа — `/` ✓ | тест |
| 3 | Каждая роль | меню и главная | только доступные модули, без «серых» карточек ✓ | тест, скриншоты 02, 10 |
| 4 | Student | `/students` в адресной строке | 403, 0 запросов к `/students` ✓ | тест, замер, скриншот 13 |
| 5 | Student | `/students/2/signals` (чужие сигналы) | 403 ✓ | тест |
| 6 | Student | `/model`, `/reports` | 403; файл `reports-*.js` не загружается ✓ | тест, замер |
| 7 | Student | `GET /signals?studentId=2`, `GET /checkins` напрямую | 403 ✓ | замер |
| 8 | Student | `POST /me/checkins` с `"studentId": 2` в теле | запись сохранена для **своего** studentId = 1 ✓ | замер, curl |
| 9 | Student | `GET /me/checkins` | в ответе только свои записи (0 чужих) ✓ | тест, замер |
| 10 | Student | подмена роли на `admin` в localStorage | меню полное, но API — 403, данных нет ✓ | тест, скриншот 16 |
| 11 | Counselor | `/admin/users`, `/wellbeing` | 403 ✓ | тест, скриншот 09 |
| 12 | Counselor | карточка студента | статус сопровождения есть, кнопки удаления **нет** ✓ | тест, скриншот 04 |
| 13 | Counselor | `PATCH /students/2 {"riskScore": 0}` (подменить прогноз) | 400: можно менять только `caseStatus` ✓ | curl |
| 14 | Counselor | `DELETE /students/5` | 403 ✓ | тест |
| 15 | Administrator | `POST /students`, `DELETE /users/2`, `PATCH /predictions/1` | 403: правил нет ✓ | тест |
| 16 | Administrator | удаление данных студента | удалены студент, его сигналы, прогнозы и опросы ✓ | браузер, curl |
| 17 | Без токена / неверный токен | `GET /students` | 401 → автоматический выход → «session has expired» ✓ | тест, замер |
| 18 | Любой | несуществующий адрес, студент `#9999`, версия `/model/v9` | 404 внутри приложения ✓ | тест, браузер |

## Как повторить вручную

1. `npm start`, войти как **Student** → в меню только Dashboard, My well-being, Profile.
2. Ввести `http://localhost:5173/students` → 403.
3. DevTools → Application → Local Storage → `edusense-session` → заменить `"role":"student"` на `"role":"admin"` → обновить страницу → меню полное, но на `/students` — **Error 403** от сервера.
4. Войти как **Counselor**, открыть студента → кнопки «Erase student data» нет; `/admin/users` → 403.
5. Выйти, открыть `http://localhost:5173/students?risk=High` → вход → снова список с фильтром.
