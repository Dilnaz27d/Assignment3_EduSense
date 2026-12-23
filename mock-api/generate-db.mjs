// Генерирует учебную базу mock-api/db.json (и исходную копию db.seed.json).
//
// ВСЕ ДАННЫЕ СИНТЕТИЧЕСКИЕ. Это не реальные студенты и не результаты
// настоящей модели: значения подобраны так, чтобы интерфейс выглядел правдоподобно.
// Зерно фиксировано, поэтому результат всегда одинаковый. Запуск: npm run seed
//
// Модальности (как в теме диссертации, без аудио и видео):
//   1) поведение в LMS:       входы в систему, сдача заданий в срок
//   2) учёба:                 посещаемость, средний балл
//   3) еженедельный опрос:    настроение, сон, стресс, сумма баллов PHQ-9
//   4) текст опроса:          тональность свободного ответа (sentiment)
import { writeFileSync } from 'node:fs';

let seed = 2026;
const random = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[Math.floor(random() * list.length)];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const noise = (size) => (random() - 0.5) * 2 * size;
const round = (v, digits = 0) => Math.round(v * 10 ** digits) / 10 ** digits;

const FIRST_F = ['Aigerim', 'Aruzhan', 'Madina', 'Kamila', 'Zhanel', 'Aisulu', 'Dana', 'Tomiris', 'Ayana', 'Asel', 'Anna'];
const FIRST_M = ['Alikhan', 'Nurlan', 'Daniyar', 'Arman', 'Yerlan', 'Timur', 'Sanzhar', 'Dias', 'Askar', 'Bekzat', 'Amir'];
const LAST_M = ['Akhmetov', 'Bekov', 'Serikbayev', 'Nurlanov', 'Omarov', 'Zhumabekov', 'Kassymov', 'Abenov',
  'Tulegenov', 'Iskakov', 'Sadykov', 'Mukanov', 'Smagulov', 'Yesenov', 'Karimov', 'Orazov'];
const LAST_F = LAST_M.map((n) => `${n}a`).concat(['Kim', 'Li']);
function randomName() {
  return random() < 0.5 ? [pick(FIRST_F), pick(LAST_F)] : [pick(FIRST_M), pick(LAST_M.concat(['Kim', 'Li']))];
}
const FACULTIES = ['Computer Science', 'Software Engineering', 'Cybersecurity', 'Data Science', 'Media Technologies'];
const GROUP_PREFIX = { 'Computer Science': 'CS', 'Software Engineering': 'SE', Cybersecurity: 'CY', 'Data Science': 'DS', 'Media Technologies': 'MT' };
const WEEKS = 8;

// Факторы, которые модель «показывает» как главные причины прогноза
const FACTORS = {
  mood: 'Low mood (survey)',
  phq: 'Elevated PHQ-9 score (survey)',
  sleep: 'Short sleep (survey)',
  stress: 'High stress (survey)',
  lms: 'Drop in LMS activity',
  ontime: 'Late assignment submissions',
  attendance: 'Low attendance',
  sentiment: 'Negative tone in free-text answers',
};

const logistic = (x) => 1 / (1 + Math.exp(-x));
const levelOf = (score) => (score >= 0.66 ? 'High' : score >= 0.4 ? 'Medium' : 'Low');

// Сигналы одной недели для «скрытого» уровня неблагополучия strain (0..1)
function weekSignals(strain) {
  return {
    lmsLogins: int(0, 2) + Math.round(clamp(14 - 11 * strain + noise(3), 0, 25)),
    onTimeRate: round(clamp(96 - 55 * strain + noise(10), 10, 100)),
    attendance: round(clamp(97 - 45 * strain + noise(8), 20, 100)),
    avgGrade: round(clamp(88 - 30 * strain + noise(8), 30, 100)),
    sleepHours: round(clamp(7.8 - 3 * strain + noise(0.8), 3.5, 10), 1),
    mood: Math.round(clamp(4.6 - 3 * strain + noise(0.7), 1, 5)),
    stress: Math.round(clamp(1.5 + 3.2 * strain + noise(0.7), 1, 5)),
    phq9: Math.round(clamp(2 + 20 * strain + noise(3), 0, 27)),
    sentiment: round(clamp(0.55 - 1.2 * strain + noise(0.25), -1, 1), 2),
  };
}

// «Прогноз модели»: взвешенная сумма отклонений + шум (имитация, не настоящая сеть)
function predict(s, version) {
  const parts = {
    mood: (4 - s.mood) / 3,
    phq: s.phq9 / 27,
    sleep: (7.5 - s.sleepHours) / 4,
    stress: (s.stress - 2) / 3,
    lms: (12 - s.lmsLogins) / 12,
    ontime: (90 - s.onTimeRate) / 80,
    attendance: (95 - s.attendance) / 70,
    sentiment: (0.3 - s.sentiment) / 1.3,
  };
  const weights = version === 'v1.0'
    ? { lms: 2.2, ontime: 1.6, attendance: 1.4 }
    : version === 'v1.1'
      ? { mood: 1.1, phq: 1.8, sleep: 0.8, stress: 0.8, lms: 1, ontime: 0.7, attendance: 0.6 }
      : { mood: 1, phq: 1.7, sleep: 0.8, stress: 0.8, lms: 0.9, ontime: 0.6, attendance: 0.6, sentiment: 1 };
  let x = -2.7;
  const contributions = [];
  for (const [key, w] of Object.entries(weights)) {
    x += w * parts[key];
    contributions.push([key, w * parts[key]]);
  }
  const score = round(clamp(logistic(x * 1.0) + noise(0.04), 0.01, 0.99), 2);
  const topFactors = contributions
    .filter(([, c]) => c > 0.05)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key]) => FACTORS[key]);
  return { score, level: levelOf(score), topFactors };
}

const versionForWeek = (week) => (week <= 4 ? 'v1.1' : 'v2.0');

const students = [];
const signals = [];
const predictions = [];
const checkins = [];

for (let i = 1; i <= 300; i += 1) {
  const [first, last] = i === 1 ? ['Aruzhan', 'Bekova'] : randomName();
  const consent = i <= 2 || random() < 0.92;
  // базовый уровень неблагополучия: у большинства низкий, у части — средний/высокий
  const roll = random();
  const base = roll < 0.6 ? random() * 0.25 : roll < 0.9 ? 0.25 + random() * 0.3 : 0.55 + random() * 0.35;
  const trend = random() < 0.2 ? 0.04 + random() * 0.04 : noise(0.015); // у 20% — ухудшение по неделям

  let latest = null;
  if (consent) {
    for (let week = 1; week <= WEEKS; week += 1) {
      const strain = clamp(base + trend * (week - 1) + noise(0.06), 0, 1);
      const s = weekSignals(strain);
      signals.push({ id: signals.length + 1, studentId: i, week, ...s });
      const version = versionForWeek(week);
      const p = predict(s, version);
      predictions.push({ id: predictions.length + 1, studentId: i, week, modelVersion: version, ...p });
      latest = p;
      // самоотчёты для первых двух студентов (демо-аккаунты роли Student)
      if (i <= 2) {
        checkins.push({
          id: checkins.length + 1,
          studentId: i,
          week,
          mood: s.mood,
          sleepHours: s.sleepHours,
          stress: s.stress,
          note: '',
        });
      }
    }
  }

  const level = latest?.level ?? 'Not processed';
  const caseRoll = random();
  const caseStatus = level === 'High'
    ? caseRoll < 0.35 ? 'Monitoring' : caseRoll < 0.7 ? 'Contacted' : caseRoll < 0.9 ? 'Referred' : 'No action'
    : level === 'Medium'
      ? caseRoll < 0.45 ? 'Monitoring' : 'No action'
      : 'No action';

  const faculty = pick(FACULTIES);
  students.push({
    id: i,
    name: `${first} ${last}`,
    email: `${first}.${last}.${i}@edusense.kz`.toLowerCase(),
    faculty,
    year: int(1, 4),
    group: `${GROUP_PREFIX[faculty]}-${int(22, 25)}0${int(1, 9)}`,
    consent,
    riskScore: latest?.score ?? null,
    riskLevel: level,
    topFactors: latest?.topFactors ?? [],
    caseStatus,
    lastWeek: consent ? WEEKS : null,
  });
}

// Реестр версий модели. МЕТРИКИ ИЛЛЮСТРАТИВНЫЕ (синтетические), не результаты исследования.
const models = [
  {
    id: 1,
    version: 'v1.0',
    status: 'archived',
    name: 'Baseline MLP on LMS activity',
    architecture: 'Multilayer perceptron, 2 hidden layers',
    modalities: ['LMS activity', 'Academic records'],
    trainedOn: 'Weeks 1–4, synthetic cohort',
    metrics: { auc: 0.71, f1: 0.52, precision: 0.55, recall: 0.49 },
    featureImportance: [['LMS logins', 0.38], ['On-time submissions', 0.34], ['Attendance', 0.28]],
  },
  {
    id: 2,
    version: 'v1.1',
    status: 'archived',
    name: 'Early-fusion MLP: LMS + academics + survey',
    architecture: 'Concatenated features → MLP, dropout 0.3',
    modalities: ['LMS activity', 'Academic records', 'Weekly survey'],
    trainedOn: 'Weeks 1–4, synthetic cohort',
    metrics: { auc: 0.8, f1: 0.63, precision: 0.64, recall: 0.62 },
    featureImportance: [['PHQ-9 score', 0.3], ['Mood', 0.18], ['LMS logins', 0.15], ['Sleep', 0.13], ['Stress', 0.12], ['On-time submissions', 0.07], ['Attendance', 0.05]],
  },
  {
    id: 3,
    version: 'v2.0',
    status: 'production',
    name: 'Late-fusion network with text branch',
    architecture: 'Per-modality encoders (MLP for numeric data, BiLSTM for free-text answers) → attention fusion → sigmoid',
    modalities: ['LMS activity', 'Academic records', 'Weekly survey', 'Free-text answers'],
    trainedOn: 'Weeks 1–8, synthetic cohort',
    metrics: { auc: 0.86, f1: 0.7, precision: 0.68, recall: 0.73 },
    featureImportance: [['PHQ-9 score', 0.26], ['Text sentiment', 0.17], ['Mood', 0.15], ['LMS logins', 0.12], ['Sleep', 0.11], ['Stress', 0.09], ['On-time submissions', 0.06], ['Attendance', 0.04]],
  },
];

const users = [
  { id: 1, name: 'Aliya Admin', email: 'admin@edusense.kz', password: 'admin123', role: 'admin' },
  { id: 2, name: 'Saule Counselor', email: 'counselor@edusense.kz', password: 'counselor123', role: 'counselor' },
  { id: 3, name: students[0].name, email: 'student@edusense.kz', password: 'student123', role: 'student', studentId: 1 },
  { id: 4, name: 'Marat Counselor', email: 'marat@edusense.kz', password: 'marat123', role: 'counselor' },
  { id: 5, name: students[1].name, email: 'student2@edusense.kz', password: 'student234', role: 'student', studentId: 2 },
];

const db = JSON.stringify({ users, students, signals, predictions, checkins, models }, null, 2);
writeFileSync(new URL('./db.json', import.meta.url), db);
writeFileSync(new URL('./db.seed.json', import.meta.url), db);

const count = (level) => students.filter((s) => s.riskLevel === level).length;
console.log(
  `users ${users.length}, students ${students.length} (High ${count('High')}, Medium ${count('Medium')}, Low ${count('Low')}, ` +
    `not processed ${count('Not processed')}), signals ${signals.length}, predictions ${predictions.length}, checkins ${checkins.length}`,
);
