import { useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import { selectMyCheckins } from '../model/wellbeingSlice';

function Bar({ value, max, tone }) {
  return (
    <span className="mini">
      <span className="mini__track">
        <span className={`mini__fill mini__fill--${tone}`} style={{ width: `${(value / max) * 100}%` }} />
      </span>
      <span className="mini__value">{value}</span>
    </span>
  );
}

// /wellbeing — история своих записей по неделям.
export default function MyCheckins() {
  const { items } = useSelector(selectMyCheckins);
  const [searchParams] = useSearchParams();

  return (
    <div className="stack">
      {searchParams.get('saved') && (
        <p className="notice notice--success" role="status">
          Thank you! Your check-in has been saved.
        </p>
      )}
      {items.length === 0 ? (
        <div className="card">
          No check-ins yet. <Link to="check-in">Fill in your first one</Link>.
        </div>
      ) : (
        <div className="card">
          <table className="table" data-testid="my-checkins">
            <thead>
              <tr>
                <th>Week</th>
                <th>Mood (1–5)</th>
                <th>Sleep, h</th>
                <th>Stress (1–5)</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td>{c.week}</td>
                  <td><Bar value={c.mood} max={5} tone="blue" /></td>
                  <td><Bar value={c.sleepHours} max={10} tone="blue" /></td>
                  <td><Bar value={c.stress} max={5} tone="orange" /></td>
                  <td className="small">{c.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
