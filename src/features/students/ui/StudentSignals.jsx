import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { ErrorMessage, Loader } from '../../../shared/ui';
import { fetchSignals, selectSignals, selectStudent } from '../model/studentsSlice';

// Группы признаков по модальностям (как во входном слое модели)
const MODALITIES = [
  {
    name: 'LMS activity',
    columns: [
      ['lmsLogins', 'Logins / week'],
      ['onTimeRate', 'On-time, %'],
    ],
  },
  {
    name: 'Academic records',
    columns: [
      ['attendance', 'Attendance, %'],
      ['avgGrade', 'Avg grade'],
    ],
  },
  {
    name: 'Weekly survey',
    columns: [
      ['mood', 'Mood 1–5'],
      ['sleepHours', 'Sleep, h'],
      ['stress', 'Stress 1–5'],
      ['phq9', 'PHQ-9'],
    ],
  },
  { name: 'Free text', columns: [['sentiment', 'Sentiment']] },
];

// /students/:studentId/signals — мультимодальные данные по неделям.
// Загрузка неблокирующая: здесь явно обрабатываются loading / failed / succeeded.
export default function StudentSignals() {
  const { studentId } = useParams();
  const id = Number(studentId);
  const student = useSelector((state) => selectStudent(state, id));
  const entry = useSelector((state) => selectSignals(state, id));
  const dispatch = useDispatch();

  if (student && !student.consent) {
    return <div className="notice">The student has not given consent, so no signals are collected or processed.</div>;
  }
  if (!entry || entry.status === 'loading' || entry.status === 'idle') return <Loader text="Loading signals..." />;
  if (entry.status === 'failed') {
    return <ErrorMessage error={entry.error} onRetry={() => dispatch(fetchSignals(id))} />;
  }

  return (
    <div className="card table-scroll">
      <table className="table table--compact">
        <thead>
          <tr>
            <th rowSpan={2}>Week</th>
            {MODALITIES.map((m) => (
              <th key={m.name} colSpan={m.columns.length} className="th-group">
                {m.name}
              </th>
            ))}
          </tr>
          <tr>
            {MODALITIES.flatMap((m) => m.columns).map(([key, label]) => (
              <th key={key}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entry.items.map((row) => (
            <tr key={row.id}>
              <td>{row.week}</td>
              {MODALITIES.flatMap((m) => m.columns).map(([key]) => (
                <td key={key}>{row[key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Synthetic demo data. PHQ-9: 0–27, higher means more depressive symptoms reported.</p>
    </div>
  );
}
