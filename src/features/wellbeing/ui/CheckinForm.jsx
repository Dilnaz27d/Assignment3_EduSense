import { Form, useActionData, useNavigation } from 'react-router-dom';

function Scale({ name, label, low, high, error }) {
  return (
    <fieldset className="scale">
      <legend>{label}</legend>
      <div className="scale__options">
        <span className="muted small">{low}</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="scale__option">
            <input type="radio" name={name} value={n} aria-label={`${label}: ${n}`} />
            {n}
          </label>
        ))}
        <span className="muted small">{high}</span>
      </div>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

// /wellbeing/check-in — форма отправляется в ACTION маршрута (routes/loaders.js).
// Ошибки проверки возвращаются из action и читаются через useActionData.
export default function CheckinForm() {
  const result = useActionData();
  const navigation = useNavigation();
  const submitting = navigation.state === 'submitting';
  const errors = result?.errors ?? {};

  return (
    <Form method="post" className="card form" noValidate>
      <h2>How was your week?</h2>
      <Scale name="mood" label="Mood" low="very low" high="very good" error={errors.mood} />
      <Scale name="stress" label="Stress" low="none" high="very high" error={errors.stress} />
      <label className="field">
        Average sleep per night, hours
        <input className="input input--short" type="number" name="sleepHours" min="0" max="14" step="0.5" />
        {errors.sleepHours && <span className="field-error">{errors.sleepHours}</span>}
      </label>
      <label className="field">
        Anything you want to share? (optional)
        <textarea className="input" name="note" rows={3} maxLength={500} />
      </label>
      {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
      <button type="submit" className="btn btn--primary" disabled={submitting}>
        {submitting ? 'Saving...' : 'Save check-in'}
      </button>
    </Form>
  );
}
