import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useSearchParams } from 'react-router-dom';
import { login, selectCurrentUser, selectLoginError, selectLoginStatus, selectLogoutReason } from '../model/authSlice';
import { roleLabel } from '../../../shared/auth/permissions';

// Демо-аккаунты для защиты: по одному на каждую роль.
const DEMO_ACCOUNTS = [
  { email: 'admin@edusense.kz', password: 'admin123', role: 'admin' },
  { email: 'counselor@edusense.kz', password: 'counselor123', role: 'counselor' },
  { email: 'student@edusense.kz', password: 'student123', role: 'student' },
];

// Разрешаем возврат только на внутренние адреса (защита от open redirect)
const safeRedirect = (from) => (from && from.startsWith('/') && !from.startsWith('//') ? from : '/');

export default function LoginPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const status = useSelector(selectLoginStatus);
  const error = useSelector(selectLoginError);
  const logoutReason = useSelector(selectLogoutReason);
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });

  // Сохранение навигационного состояния: после входа — туда, куда шёл пользователь
  const from = safeRedirect(searchParams.get('from'));
  if (user) return <Navigate to={from} replace />;

  const submit = (credentials) => dispatch(login(credentials));

  return (
    <div className="login">
      <form
        className="login__card card"
        onSubmit={(event) => {
          event.preventDefault();
          submit(form);
        }}
      >
        <div className="brand brand--large">EduSense</div>
        <p className="muted small brand__tagline">Student behavior and well-being monitoring</p>
        <h1>Sign in</h1>
        {logoutReason === 'expired' && (
          <p className="notice notice--error">Your session has expired. Please sign in again.</p>
        )}
        {searchParams.get('from') && (
          <p className="notice notice--info">Please sign in to open <code>{from}</code>.</p>
        )}
        <label className="field">
          Email
          <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="field">
          Password
          <input className="input" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {status === 'failed' && <p className="notice notice--error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary" disabled={status === 'loading'}>
          {status === 'loading' ? 'Signing in...' : 'Sign in'}
        </button>

        <div className="demo">
          <p className="muted small">Demo accounts (one per role):</p>
          {DEMO_ACCOUNTS.map((account) => (
            <button key={account.role} type="button" className="btn demo__btn" disabled={status === 'loading'} onClick={() => submit(account)}>
              <strong>{roleLabel(account.role)}</strong>
              <span className="muted small">{account.email} / {account.password}</span>
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
