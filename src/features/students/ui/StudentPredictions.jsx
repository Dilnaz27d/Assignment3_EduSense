import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { Can, ErrorMessage, Loader } from '../../../shared/ui';
import { RiskMeter } from '../../../shared/ui/RiskMeter';
import { fetchPredictions, selectPredictions, selectStudent } from '../model/studentsSlice';

// /students/:studentId/predictions — история прогнозов модели по неделям.
export default function StudentPredictions() {
  const { studentId } = useParams();
  const id = Number(studentId);
  const student = useSelector((state) => selectStudent(state, id));
  const entry = useSelector((state) => selectPredictions(state, id));
  const dispatch = useDispatch();

  if (student && !student.consent) {
    return <div className="notice">No consent — the model does not process this student's data.</div>;
  }
  if (!entry || entry.status === 'loading' || entry.status === 'idle') return <Loader text="Loading predictions..." />;
  if (entry.status === 'failed') {
    return <ErrorMessage error={entry.error} onRetry={() => dispatch(fetchPredictions(id))} />;
  }

  return (
    <div className="card">
      <table className="table">
        <thead>
          <tr>
            <th>Week</th>
            <th>Model</th>
            <th>Risk</th>
            <th>Main factors</th>
          </tr>
        </thead>
        <tbody>
          {entry.items.map((p) => (
            <tr key={p.id}>
              <td>{p.week}</td>
              <td>
                <Can permission="model:read" fallback={p.modelVersion}>
                  <Link to={`/model/${p.modelVersion}`}>{p.modelVersion}</Link>
                </Can>
              </td>
              <td>
                <RiskMeter score={p.score} level={p.level} />
              </td>
              <td className="small">{p.topFactors.join(', ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
