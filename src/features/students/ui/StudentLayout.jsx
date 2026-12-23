import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Can, ErrorMessage } from '../../../shared/ui';
import { deleteStudent, selectStudent, selectStudentMutation, updateCaseStatus } from '../model/studentsSlice';
import { CASE_STATUSES } from '../model/query';
import { RiskMeter } from '../../../shared/ui/RiskMeter';

// Общий layout карточки студента (вложенный маршрут /students/:studentId).
// Шапка и вкладки остаются на месте, меняется только <Outlet /> внутри:
//   /students/:id              -> Overview
//   /students/:id/signals      -> Signals (мультимодальные данные по неделям)
//   /students/:id/predictions  -> Predictions (история прогнозов модели)
export default function StudentLayout() {
  const { studentId } = useParams();
  const id = Number(studentId);
  const student = useSelector((state) => selectStudent(state, id));
  const mutation = useSelector(selectStudentMutation);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [confirming, setConfirming] = useState(false);

  // Возврат к списку с теми же фильтрами, с которых пользователь пришёл
  const backTo = `/students${location.state?.from ?? ''}`;

  if (!student) return null; // loader гарантирует данные; null — на случай удаления

  const onErase = async () => {
    const result = await dispatch(deleteStudent(id));
    if (deleteStudent.fulfilled.match(result)) navigate(backTo, { replace: true });
    setConfirming(false);
  };

  return (
    <div className="page">
      <Link to={backTo} className="back-link">
        ← Back to risk monitoring
      </Link>

      <header className="page__header">
        <div>
          <h1>{student.name}</h1>
          <p className="muted">
            {student.faculty} · {student.group} · year {student.year}
          </p>
          <RiskMeter score={student.riskScore} level={student.riskLevel} />
        </div>

        {/* Кнопки, на которые у роли нет права, НЕ отображаются вовсе */}
        <div className="actions">
          <Can permission="students:write">
            <label className="inline-field">
              Case
              <select
                className="input"
                aria-label="Change case status"
                value={student.caseStatus}
                disabled={mutation.status === 'loading'}
                onChange={(e) => dispatch(updateCaseStatus({ id, caseStatus: e.target.value }))}
              >
                {CASE_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </Can>

          <Can permission="students:delete">
            {confirming ? (
              <>
                <button type="button" className="btn btn--danger" onClick={onErase} disabled={mutation.status === 'loading'}>
                  Confirm: erase all data
                </button>
                <button type="button" className="btn" onClick={() => setConfirming(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" className="btn btn--danger-outline" onClick={() => setConfirming(true)}>
                Erase student data
              </button>
            )}
          </Can>
        </div>
      </header>

      {mutation.status === 'failed' && <ErrorMessage error={mutation.error} />}

      <nav className="tabs" aria-label="Student sections">
        {/* state передаётся дальше, чтобы «Back» помнил фильтры и после смены вкладки */}
        <NavLink end to="." state={location.state} className="tab">
          Overview
        </NavLink>
        <NavLink to="signals" state={location.state} className="tab">
          Signals
        </NavLink>
        <NavLink to="predictions" state={location.state} className="tab">
          Predictions
        </NavLink>
      </nav>

      <Outlet />
    </div>
  );
}
