import { useSelector } from 'react-redux';
import { useRevalidator } from 'react-router-dom';
import { ErrorMessage, Loader } from '../../../shared/ui';
import { selectReport } from '../model/reportsSlice';

const percent = (value) => `${Math.round(value * 100)}%`;

// /reports — отдельный JS-чанк, загружается только при первом переходе.
// Показывает только агрегированные данные: ни одного имени студента.
export default function ReportsPage() {
  const { data, status, error } = useSelector(selectReport);
  const revalidator = useRevalidator();

  if (status === 'failed') return <div className="page"><ErrorMessage error={error} onRetry={() => revalidator.revalidate()} /></div>;
  if (!data) return <Loader text="Building analytics..." />;

  const maxCases = Math.max(1, ...data.highRiskCases.map((c) => c.count));

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Analytics</h1>
          <p className="muted">
            {data.total} students · consent given by {data.consented} ({percent(data.consented / data.total)}) · aggregated,
            de-identified · lazy-loaded module
          </p>
        </div>
      </header>
      <div className="grid-2">
        <section className="card">
          <h2>Share of high-risk students by faculty</h2>
          <ul className="bars">
            {data.faculties.map((f) => (
              <li key={f.faculty} className="bars__row">
                <span className="bars__label">{f.faculty}</span>
                <span className="bars__track">
                  <span className="bars__fill bars__fill--high" style={{ width: percent(f.highShare / 0.4) }} />
                </span>
                <span className="bars__value">{percent(f.highShare)}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">Bar scale: 0–40%.</p>
        </section>
        <section className="card">
          <h2>Follow-up of high-risk students</h2>
          <ul className="bars">
            {data.highRiskCases.map((c) => (
              <li key={c.status} className="bars__row">
                <span className="bars__label">{c.status}</span>
                <span className="bars__track">
                  <span className="bars__fill" style={{ width: `${(c.count / maxCases) * 100}%` }} />
                </span>
                <span className="bars__value">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card grid-span">
          <h2>Average week-8 signals by predicted risk level</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Risk level</th>
                <th>Students</th>
                <th>PHQ-9</th>
                <th>Mood 1–5</th>
                <th>Sleep, h</th>
                <th>LMS logins</th>
                <th>Text sentiment</th>
              </tr>
            </thead>
            <tbody>
              {data.signalsByLevel.map((row) => (
                <tr key={row.level}>
                  <td>{row.level}</td>
                  <td>{row.students}</td>
                  <td>{row.phq9.toFixed(1)}</td>
                  <td>{row.mood.toFixed(1)}</td>
                  <td>{row.sleepHours.toFixed(1)}</td>
                  <td>{row.lmsLogins.toFixed(1)}</td>
                  <td>{row.sentiment.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">Synthetic demo data.</p>
        </section>
      </div>
    </div>
  );
}
