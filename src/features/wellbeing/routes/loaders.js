import { data, redirect } from 'react-router-dom';
import { dispatchWithAbort, requireAccess } from '../../../shared/router/guards';
import { fetchConsent, fetchMyCheckins, submitCheckin } from '../model/wellbeingSlice';

// /wellbeing — общий layout. Две загрузки идут ПАРАЛЛЕЛЬНО, обе отменяются при уходе.
export const wellbeingLoader = (store) => async ({ request }) => {
  requireAccess(store, request, 'wellbeing:self');
  await Promise.all([
    dispatchWithAbort(store, request, fetchMyCheckins),
    dispatchWithAbort(store, request, fetchConsent),
  ]);
  return null;
};

// /wellbeing/check-in — ACTION маршрута: обрабатывает отправку <Form method="post">.
// Проверка на клиенте -> thunk (POST /me/checkins) -> переход к истории.
export const checkinAction = (store) => async ({ request }) => {
  requireAccess(store, request, 'wellbeing:self');
  const form = await request.formData();
  const checkin = {
    mood: Number(form.get('mood')),
    stress: Number(form.get('stress')),
    sleepHours: Number(form.get('sleepHours')),
    note: String(form.get('note') ?? '').trim(),
  };
  const errors = {};
  if (!(checkin.mood >= 1 && checkin.mood <= 5)) errors.mood = 'Choose your mood (1–5).';
  if (!(checkin.stress >= 1 && checkin.stress <= 5)) errors.stress = 'Choose your stress level (1–5).';
  if (!(form.get('sleepHours') !== '' && checkin.sleepHours >= 0 && checkin.sleepHours <= 14)) errors.sleepHours = 'Sleep must be 0–14 hours.';
  if (Object.keys(errors).length > 0) return data({ errors }, { status: 400 });

  const result = await store.dispatch(submitCheckin(checkin));
  if (submitCheckin.rejected.match(result)) {
    return data({ errors: { form: result.payload?.message ?? 'Could not save the check-in' } }, { status: 400 });
  }
  return redirect('/wellbeing?saved=1');
};
