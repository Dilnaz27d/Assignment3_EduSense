// Тестовый REST API на json-server с входом в систему и проверкой прав.
// Запуск: npm run api  ->  http://localhost:3001
//
//   POST  /auth/login          { email, password } -> { token, user }
//   GET   /students?q=&faculty=&riskLevel=&caseStatus=&_page=&_limit=&_sort=&_order=
//   GET   /students/:id        PATCH /students/:id { caseStatus }   DELETE /students/:id
//   GET   /signals?studentId=  GET /predictions?studentId=          (мультимодальные данные)
//   GET   /models, /models/:id (реестр версий модели)
//   GET   /users, PATCH /users/:id { role }
//   GET   /me/checkins, POST /me/checkins, GET /me/consent, PATCH /me/consent  (только свои данные)
const path = require('node:path');
const jsonServer = require('json-server');
const { checkAccess } = require('./access.cjs');

const PORT = Number(process.env.PORT ?? 3001);
const DELAY_MS = Number(process.env.API_DELAY ?? 500); // задержка, чтобы было видно состояние загрузки

const CASE_STATUSES = ['No action', 'Monitoring', 'Contacted', 'Referred'];
const ROLES = ['admin', 'counselor', 'student'];

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const db = () => router.db;
const users = () => db().get('users');

server.use(jsonServer.defaults({ logger: true }));
server.use(jsonServer.bodyParser);
server.use((req, res, next) => setTimeout(next, DELAY_MS));

const withoutPassword = ({ password: _password, ...user }) => user;

// Вход: ищем пользователя по email и паролю, выдаём токен.
server.post('/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const user = users().find({ email, password }).value();
  if (!user) {
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  res.json({ token: `mock-token-${user.id}`, user: withoutPassword(user) });
});

// Проверка прав для всех остальных запросов. Пользователь сохраняется в req.user.
server.use((req, res, next) => {
  if (req.method === 'OPTIONS') return next();
  const result = checkAccess(
    { method: req.method, path: req.path, authorization: req.headers.authorization },
    (id) => users().find({ id }).value(),
  );
  if (result.status !== 200) {
    return res.status(result.status).json({ message: result.message });
  }
  req.user = result.user;
  next();
});

// ---------- «Свои» данные студента (объектный уровень доступа) ----------
// studentId НИКОГДА не берётся из запроса: только из пользователя, найденного по токену.
// Поэтому студент физически не может прочитать или записать чужие данные (защита от IDOR).
server.get('/me/checkins', (req, res) => {
  const items = db().get('checkins').filter({ studentId: req.user.studentId }).sortBy('week').value();
  res.json(items);
});

server.post('/me/checkins', (req, res) => {
  const { mood, sleepHours, stress, note = '' } = req.body ?? {};
  const valid =
    Number.isInteger(mood) && mood >= 1 && mood <= 5 &&
    Number.isInteger(stress) && stress >= 1 && stress <= 5 &&
    typeof sleepHours === 'number' && sleepHours >= 0 && sleepHours <= 14 &&
    typeof note === 'string' && note.length <= 500;
  if (!valid) return res.status(400).json({ message: 'Invalid check-in: mood and stress 1–5, sleep 0–14 h, note ≤ 500 chars' });

  const own = db().get('checkins').filter({ studentId: req.user.studentId });
  const week = (own.map('week').max().value() ?? 0) + 1;
  const item = { id: Date.now(), studentId: req.user.studentId, week, mood, sleepHours, stress, note };
  db().get('checkins').push(item).write();
  res.status(201).json(item);
});

server.get('/me/consent', (req, res) => {
  const student = db().get('students').find({ id: req.user.studentId }).value();
  res.json({ consent: Boolean(student?.consent) });
});

server.patch('/me/consent', (req, res) => {
  const { consent } = req.body ?? {};
  if (typeof consent !== 'boolean') return res.status(400).json({ message: '"consent" must be true or false' });
  db().get('students').find({ id: req.user.studentId }).assign({ consent }).write();
  res.json({ consent });
});

// ---------- Защита от подмены полей (mass assignment) ----------
// Сотрудник может менять у студента ТОЛЬКО статус сопровождения, а админ у пользователя — только роль.
const allowOnly = (fields, check) => (req, res, next) => {
  const keys = Object.keys(req.body ?? {});
  if (keys.length === 0 || keys.some((k) => !fields.includes(k)) || !check(req.body)) {
    return res.status(400).json({ message: `Only ${fields.join(', ')} can be changed` });
  }
  next();
};
server.patch('/students/:id', allowOnly(['caseStatus'], (b) => CASE_STATUSES.includes(b.caseStatus)));
server.patch('/users/:id', allowOnly(['role'], (b) => ROLES.includes(b.role)));

// Удаление студента = удаление ВСЕХ его данных (право на удаление персональных данных).
server.delete('/students/:id', (req, res, next) => {
  const studentId = Number(req.params.id);
  for (const collection of ['signals', 'predictions', 'checkins']) {
    db().get(collection).remove({ studentId }).write();
  }
  next(); // сам студент удаляется стандартным роутером json-server
});

// Пароли никогда не уходят клиенту.
router.render = (req, res) => {
  const data = res.locals.data;
  if (req.path.startsWith('/users')) {
    res.jsonp(Array.isArray(data) ? data.map(withoutPassword) : withoutPassword(data));
  } else {
    res.jsonp(data);
  }
};

server.use(router);
server.listen(PORT, () => {
  console.log(`EduSense mock API: http://localhost:${PORT} (delay ${DELAY_MS} ms)`);
});
