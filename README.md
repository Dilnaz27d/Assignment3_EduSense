# EduSense — мониторинг поведения студентов и признаков депрессивных состояний

Учебный проект по **Assignment 3: Implementation of Reactive Data Processing and Advanced Client-Side Routing** (путь React).

EduSense — фронтенд системы, которая показывает результаты нейросетевой модели, прогнозирующей поведение студентов и риск признаков депрессивных состояний по мультимодальным данным. Проект связан с темой магистерской диссертации *«Development of a Neural Network Model for Predicting Student Behavior and Detecting Signs of Depressive States Based on Multimodal Data Analysis»*: это интерфейс, через который результаты такой модели могли бы использоваться в университете.

> **Все данные синтетические.** Студенты, сигналы, прогнозы и метрики модели сгенерированы скриптом `mock-api/generate-db.mjs`. Это не реальные люди и не результаты исследования. Оценка риска в интерфейсе — сигнал для скрининга, а не диагноз.

## Связь с диссертацией

| Элемент диссертации | Как отражён в EduSense |
|---|---|
| Мультимодальные данные | 4 модальности без аудио и видео: активность в LMS (входы, сдача в срок), учёба (посещаемость, средний балл), еженедельный опрос (настроение, сон, стресс, PHQ-9), тональность свободных ответов в опросе |
| Нейросетевая модель | реестр версий `/model`: базовая MLP → early fusion → late fusion с BiLSTM-веткой для текста; метрики ROC AUC, F1, Precision, Recall и важность признаков |
| Прогноз поведения и риска | уровень риска (Low / Medium / High), вероятность 0–1 и три главных фактора по каждому студенту, история прогнозов по неделям |
| Сбор данных через опрос | роль Student заполняет еженедельный опрос о себе в разделе «My well-being» |
| Этика и конфиденциальность | согласие на обработку данных, доступ по ролям, агрегированная аналитика без имён, удаление данных по запросу, предупреждение «не диагноз» |

## Роли

| Роль в задании | Роль в EduSense | Что видит |
|---|---|---|
| Administrator | **Administrator** | всё, включая управление пользователями и удаление данных студента |
| Manager | **Counselor** (психолог / куратор) | мониторинг риска, сигналы, прогнозы, модель, аналитика; меняет статус сопровождения |
| Regular User | **Student** | только свои еженедельные опросы и своё согласие; чужих данных и прогнозов не видит |

**Недоступные функции не отображаются вообще** — ни в меню, ни на главной, ни кнопками. Если ввести адрес закрытой страницы вручную, будет страница 403, а сервер не отдаст данные.

## Соответствие требованиям задания

| Требование | Где реализовано |
|---|---|
| Task 1. Redux Toolkit, `createAsyncThunk`, loading / success / error | `src/features/*/model/*Slice.js` |
| Task 1. Связь асинхронных данных с маршрутизацией | loader'ы и action в `src/features/*/routes/loaders.js`, `dispatchWithAbort` в `src/shared/router/guards.js` |
| Task 2. Вложенные маршруты и общие layout'ы | `src/app/router.jsx`; `AppLayout`, `StudentLayout`, `ModelPage`, `WellbeingLayout`, `AdminLayout` |
| Task 2. Динамические параметры | `/students/:studentId`, `/model/:version` |
| Task 2. Фильтрация через query string | `/students?q=&faculty=&risk=&case=&sort=&order=&page=`, `/model?status=` |
| Task 2. Сохранение навигационного состояния | фильтры в URL, `location.state.from`, `?from=` после входа, `ScrollRestoration` |
| Task 2. Lazy-маршруты | `reports` (Analytics), `admin` — отдельные JS-файлы, загружаются после проверки права |
| Task 3. 3 роли, защищённые маршруты и компоненты | `permissions.json`, `guards.js`, `ProtectedRoute.jsx`, `<Can>` |
| Task 3. Тесты несанкционированного доступа | `src/app/routing.test.jsx`, `mock-api/access.test.js`, `docs/ACCESS_TESTS.md` |
| Task 4. Технический анализ | `docs/MEASUREMENTS.md`, технический отчёт |

## Запуск

Нужен **Node.js 20 или новее** (проверка: `node -v`).

```bash
npm install      # один раз
npm start        # API (порт 3001) + сайт (порт 5173)
```

Откройте <http://localhost:5173> и войдите одной кнопкой:

| Роль | Email | Пароль |
|---|---|---|
| Administrator | admin@edusense.kz | admin123 |
| Counselor | counselor@edusense.kz | counselor123 |
| Student | student@edusense.kz | student123 |

| Команда | Что делает |
|---|---|
| `npm test` | 60 автотестов (права, маршруты, гонки запросов, объектный доступ) |
| `npm run lint` | проверка кода (ESLint) |
| `npm run build` / `npm run preview` | production-сборка / её просмотр (порт 4173) |
| `npm run reset-db` | вернуть базу к исходному состоянию |
| `npm run seed` | заново сгенерировать синтетические данные |
| `API_DELAY=1500 npm run api` | API с большей задержкой, чтобы были видны загрузка и отмена |

## Структура

```
edusense/
├── mock-api/                 тестовый сервер (json-server)
│   ├── server.cjs            вход, /me/* (только свои данные), защита полей, каскадное удаление
│   ├── access.cjs            ПРАВИЛА ДОСТУПА К API
│   ├── access.test.js
│   └── generate-db.mjs       генератор синтетических данных
├── src/
│   ├── app/                  store, rootReducer, router.jsx, layouts, стили, routing.test.jsx
│   ├── shared/               httpClient, права, guards, ProtectedRoute, общие UI-компоненты
│   └── features/
│       ├── auth/             вход, выход, профиль
│       ├── dashboard/        главная (только доступные модули)
│       ├── students/         мониторинг риска: список, карточка, сигналы, прогнозы
│       ├── model/            реестр версий модели
│       ├── wellbeing/        раздел студента: опросы и согласие
│       ├── reports/          LAZY: агрегированная аналитика
│       └── admin/            LAZY: пользователи и матрица прав
├── scripts/                  замер запросов, генерация схемы маршрутов
└── docs/                     ROUTING, ROLES, ACCESS_TESTS, MEASUREMENTS, схема, скриншоты
```

Подробнее: [ROUTING.md](docs/ROUTING.md), [ROLES.md](docs/ROLES.md), [ACCESS_TESTS.md](docs/ACCESS_TESTS.md), [MEASUREMENTS.md](docs/MEASUREMENTS.md).
