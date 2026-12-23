import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigation, useNavigationType, useRevalidator, useSearchParams } from 'react-router-dom';
import { Badge, ErrorMessage, Loader, Pagination } from '../../../shared/ui';
import { caseTone } from '../../../shared/ui/statusTone';
import { RiskMeter } from '../../../shared/ui/RiskMeter';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { selectStudentList } from '../model/studentsSlice';
import {
  CASE_STATUSES, DEFAULT_QUERY, FACULTIES, PAGE_SIZE, queryKey, readStudentQuery, RISK_LEVELS, toSearchParams,
} from '../model/query';

// Поле поиска со своим состоянием. Запрос уходит только после паузы 300 мс.
function SearchBox({ initialValue, onSearch }) {
  const [text, setText] = useState(initialValue);
  const debounced = useDebouncedValue(text.trim(), 300);

  useEffect(() => {
    if (debounced !== initialValue) onSearch(debounced);
    // initialValue намеренно не в зависимостях: реагируем только на ввод
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <input
      type="search"
      className="input"
      placeholder="Search by name, email or group..."
      aria-label="Search students"
      value={text}
      onChange={(event) => setText(event.target.value)}
    />
  );
}

export default function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useMemo(() => readStudentQuery(searchParams), [searchParams]);
  const key = queryKey(query);
  const list = useSelector((state) => selectStudentList(state, key));

  const navigation = useNavigation();
  const location = useLocation();
  const navigationType = useNavigationType();
  const revalidator = useRevalidator();
  const isRefreshing = navigation.state === 'loading' && navigation.location?.pathname === '/students';

  // Изменение фильтров = переход на новый URL. Loader сам загрузит данные.
  const update = (changes, options) => {
    const next = { ...query, page: 1, ...changes };
    setSearchParams(toSearchParams(next), options);
  };

  const pageCount = Math.max(1, Math.ceil((list?.total ?? 0) / PAGE_SIZE));
  const from = (query.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(query.page * PAGE_SIZE, list?.total ?? 0);
  // При переходе «Назад/Вперёд» поле поиска пересоздаётся со значением из URL
  const searchKey = navigationType === 'POP' ? location.key : 'typing';

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Risk monitoring</h1>
          <p className="muted">
            Latest model prediction per student (week 8). Filters, sorting and the page are stored in the URL.
          </p>
        </div>
      </header>

      <section className="toolbar" aria-label="Filters">
        <SearchBox key={searchKey} initialValue={query.q} onSearch={(q) => update({ q }, { replace: true })} />
        <select className="input" aria-label="Faculty" value={query.faculty} onChange={(e) => update({ faculty: e.target.value })}>
          <option value="all">All faculties</option>
          {FACULTIES.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select className="input" aria-label="Risk level" value={query.risk} onChange={(e) => update({ risk: e.target.value })}>
          <option value="all">Any risk level</option>
          {RISK_LEVELS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select className="input" aria-label="Case status" value={query.case} onChange={(e) => update({ case: e.target.value })}>
          <option value="all">Any case status</option>
          {CASE_STATUSES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          className="input"
          aria-label="Sort"
          value={`${query.sort}:${query.order}`}
          onChange={(e) => {
            const [sort, order] = e.target.value.split(':');
            update({ sort, order });
          }}
        >
          <option value="riskScore:desc">Risk: high to low</option>
          <option value="riskScore:asc">Risk: low to high</option>
          <option value="name:asc">Name A–Z</option>
          <option value="year:asc">Year: 1 → 4</option>
        </select>
        <button
          type="button"
          className="btn"
          onClick={() => setSearchParams(toSearchParams(DEFAULT_QUERY))}
          disabled={key === 'default'}
        >
          Reset
        </button>
      </section>

      {list?.status === 'failed' && <ErrorMessage error={list.error} onRetry={() => revalidator.revalidate()} />}

      {list?.status === 'failed' && list.items.length === 0 ? null : !list ||
        (list.status === 'loading' && list.items.length === 0) ? (
        <Loader text="Loading students..." />
      ) : (
        <div className={isRefreshing ? 'is-refreshing' : undefined} aria-busy={isRefreshing}>
          <p className="muted" data-testid="students-count">
            {list.total === 0 ? 'No students match the filters.' : `Showing ${from}–${to} of ${list.total} students`}
            {isRefreshing && ' · updating...'}
          </p>
          {list.items.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Faculty</th>
                  <th>Risk (model v2.0)</th>
                  <th>Main factor</th>
                  <th>Case</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((student) => (
                  <tr key={student.id}>
                    <td>
                      {/* state.from — чтобы кнопка «Back» вернула к тем же фильтрам */}
                      <Link to={`/students/${student.id}`} state={{ from: location.search }}>
                        {student.name}
                      </Link>
                      <div className="muted small">
                        {student.group} · year {student.year}
                      </div>
                    </td>
                    <td>{student.faculty}</td>
                    <td>
                      <RiskMeter score={student.riskScore} level={student.riskLevel} />
                    </td>
                    <td className="small">
                      {student.consent ? (student.topFactors[0] ?? '—') : <span className="muted">No consent</span>}
                    </td>
                    <td>
                      <Badge tone={caseTone(student.caseStatus)}>{student.caseStatus}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pagination page={query.page} pageCount={pageCount} onChange={(page) => update({ page })} />
        </div>
      )}
    </div>
  );
}
