# Спецификация ролей и прав (Role and Permission Specification)

## Модель

**RBAC**: у пользователя одна роль, у роли — набор прав. Код проверяет права (`can(role, 'students:delete')`), а не названия ролей. Единственный источник правды — `src/shared/auth/permissions.json`. Его читают фронтенд (меню, loader'ы, `<Can>`), тестовый API (`mock-api/access.cjs`), страница `/admin/roles` и тест `permissions.test.js`.

Принципы:
- **deny by default** — неизвестная роль, право или запрос без правила запрещены;
- **минимальные привилегии** — студент видит только себя, у психолога нет удаления и управления пользователями;
- **недоступное не показывается** — модули и кнопки без права не отображаются вообще.

Роли не вложены друг в друга: у студента есть право `wellbeing:self`, которого нет у сотрудников. Свои ответы на опрос студент заполняет сам, а сотрудник не может писать их от его имени.

## Роли

| Роль в задании | Роль | Ключ | Демо-аккаунт |
|---|---|---|---|
| Administrator | Administrator | `admin` | admin@edusense.kz / admin123 |
| Manager | Counselor (психолог / куратор) | `counselor` | counselor@edusense.kz / counselor123 |
| Regular User | Student | `student` | student@edusense.kz / student123 |

Дополнительно: marat@edusense.kz / marat123 (Counselor), student2@edusense.kz / student234 (Student).

## Матрица прав

| Право | Что разрешает | Admin | Counselor | Student |
|---|---|:---:|:---:|:---:|
| `students:read` | список студентов с риском, сигналы, прогнозы | ✓ | ✓ | — |
| `students:write` | статус сопровождения (No action / Monitoring / Contacted / Referred) | ✓ | ✓ | — |
| `students:delete` | удаление всех данных студента | ✓ | — | — |
| `model:read` | версии модели, метрики, важность признаков | ✓ | ✓ | — |
| `reports:read` | агрегированная аналитика без имён | ✓ | ✓ | — |
| `users:manage` | пользователи и их роли | ✓ | — | — |
| `wellbeing:self` | свои опросы и согласие | — | — | ✓ |
| `profile:view` | свой профиль | ✓ | ✓ | ✓ |

## Маршруты → права

| Маршрут | Право | Admin | Counselor | Student |
|---|---|:---:|:---:|:---:|
| `/`, `/profile` | вход / `profile:view` | ✓ | ✓ | ✓ |
| `/students/*` | `students:read` | ✓ | ✓ | 403 |
| `/model/*` | `model:read` | ✓ | ✓ | 403 |
| `/reports` | `reports:read` | ✓ | ✓ | 403 |
| `/admin/*` | `users:manage` | ✓ | 403 | 403 |
| `/wellbeing/*` | `wellbeing:self` | 403 | 403 | ✓ |

## Элементы интерфейса → права (без права — не отображаются)

| Элемент | Право |
|---|---|
| пункты меню и карточки на главной | право модуля |
| выпадающий список «Case» | `students:write` |
| кнопка «Erase student data» | `students:delete` |
| ссылка на версию модели в истории прогнозов | `model:read` |
| предупреждение «оценка риска — не диагноз» на главной | `students:read` |

## API → права (сервер)

| Метод и адрес | Право | Дополнительная защита |
|---|---|---|
| `POST /auth/login` | публичный | — |
| `GET /students`, `/students/:id`, `/signals`, `/predictions` | `students:read` | — |
| `PATCH /students/:id` | `students:write` | можно менять **только** `caseStatus` (защита от подмены полей, например `riskScore`) |
| `DELETE /students/:id` | `students:delete` | удаляются также сигналы, прогнозы и опросы студента |
| `GET /models` | `model:read` | — |
| `GET /users`, `PATCH /users/:id` | `users:manage` | менять можно только `role`; пароли не отдаются |
| `GET/POST /me/checkins`, `GET/PATCH /me/consent` | `wellbeing:self` | `studentId` берётся из токена, а не из запроса (защита от IDOR) |
| всё остальное (`GET /checkins`, `POST /students`, `PATCH /predictions/1`, …) | запрещено (403) | — |

Нет токена → **401**, нет права → **403** (`Role "student" does not have permission "students:read"`).

## Три уровня защиты

1. **Маршрут (loader)** — `requireAccess()` до отрисовки и до запроса данных.
2. **Компонент** — `ProtectedRoute` (выход, 401) и `<Can>` (скрывает элементы).
3. **Сервер** — `access.cjs` + правила `/me/*`. Только этот уровень нельзя обойти из браузера.
