// Параметры списка живут в адресной строке (query string):
//   /students?q=ali&faculty=Data+Science&risk=High&case=Monitoring&sort=riskScore&order=desc&page=2
// Поэтому фильтры сохраняются при перезагрузке, кнопке «Назад» и ссылке «поделиться».

export const PAGE_SIZE = 15;
export const FACULTIES = ['Computer Science', 'Software Engineering', 'Cybersecurity', 'Data Science', 'Media Technologies'];
export const RISK_LEVELS = ['High', 'Medium', 'Low', 'Not processed'];
export const CASE_STATUSES = ['No action', 'Monitoring', 'Contacted', 'Referred'];
export const SORT_FIELDS = ['riskScore', 'name', 'year'];

// По умолчанию — сначала студенты с самым высоким риском
export const DEFAULT_QUERY = { q: '', faculty: 'all', risk: 'all', case: 'all', sort: 'riskScore', order: 'desc', page: 1 };

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

// URLSearchParams -> проверенный объект (мусор в URL заменяется значениями по умолчанию)
export function readStudentQuery(searchParams) {
  const page = Number.parseInt(searchParams.get('page') ?? '1', 10);
  return {
    q: (searchParams.get('q') ?? '').trim(),
    faculty: oneOf(searchParams.get('faculty'), FACULTIES, 'all'),
    risk: oneOf(searchParams.get('risk'), RISK_LEVELS, 'all'),
    case: oneOf(searchParams.get('case'), CASE_STATUSES, 'all'),
    sort: oneOf(searchParams.get('sort'), SORT_FIELDS, 'riskScore'),
    order: oneOf(searchParams.get('order'), ['asc', 'desc'], 'desc'),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

// Объект -> URLSearchParams (без значений по умолчанию, чтобы адрес был коротким)
export function toSearchParams(query) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (String(value) !== String(DEFAULT_QUERY[key]) && value !== '') params.set(key, String(value));
  });
  return params;
}

// Объект -> параметры json-server
export function toApiParams(query) {
  return {
    q: query.q,
    faculty: query.faculty,
    riskLevel: query.risk,
    caseStatus: query.case,
    _sort: query.sort,
    _order: query.order,
    _page: query.page,
    _limit: PAGE_SIZE,
  };
}

// Ключ кэша: одинаковые фильтры -> одинаковый ключ -> один запрос.
export const queryKey = (query) => toSearchParams(query).toString() || 'default';
