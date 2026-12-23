import { useDispatch, useSelector } from 'react-redux';
import { ErrorMessage } from '../../../shared/ui';
import { selectConsent, updateConsent } from '../model/wellbeingSlice';

// /wellbeing/consent — согласие на обработку данных моделью.
export default function ConsentPage() {
  const { value, saving, error } = useSelector(selectConsent);
  const dispatch = useDispatch();

  return (
    <section className="card stack">
      <h2>Consent to data processing</h2>
      <p>
        With your consent, your LMS activity, attendance, weekly check-ins and free-text answers are used by the model to notice
        early signs that you may need support. A counselor may then reach out to you. Without consent, none of your data are
        processed by the model.
      </p>
      <p>
        Current status:{' '}
        <strong data-testid="consent-status">{value ? 'Consent given' : 'Consent not given'}</strong>
      </p>
      {error && <ErrorMessage error={error} />}
      <div>
        <button type="button" className={`btn ${value ? '' : 'btn--primary'}`} disabled={saving} onClick={() => dispatch(updateConsent(!value))}>
          {saving ? 'Saving...' : value ? 'Withdraw consent' : 'Give consent'}
        </button>
      </div>
    </section>
  );
}
