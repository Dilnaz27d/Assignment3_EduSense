import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { selectStudent } from '../model/studentsSlice';

// Вкладка Overview (индексный дочерний маршрут /students/:studentId).
export default function StudentOverview() {
  const { studentId } = useParams();
  const student = useSelector((state) => selectStudent(state, Number(studentId)));
  if (!student) return null;

  const rows = [
    ['Student ID', `#${student.id}`],
    ['Email', student.email],
    ['Faculty / group', `${student.faculty} · ${student.group}`],
    ['Consent to data processing', student.consent ? 'Given' : 'Not given — data are not processed by the model'],
    ['Risk score (latest week)', student.riskScore === null ? '—' : student.riskScore.toFixed(2)],
    ['Case status', student.caseStatus],
  ];

  return (
    <div className="stack">
      <dl className="details card">
        {rows.map(([label, value]) => (
          <div key={label} className="details__row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {student.topFactors.length > 0 && (
        <section className="card">
          <h2>Main factors behind the prediction</h2>
          <ol className="factors">
            {student.topFactors.map((factor) => (
              <li key={factor}>{factor}</li>
            ))}
          </ol>
          <p className="muted small">
            The score is a screening signal for a conversation with a counselor, not a diagnosis.
          </p>
        </section>
      )}
    </div>
  );
}
