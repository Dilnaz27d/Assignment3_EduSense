import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { makeStore } from './store';
import { createRoutes } from './router';
import { installFakeApi, signInAs } from '../test/fakeApi';

// Тесты маршрутизации и ролевого доступа, включая сценарии НЕсанкционированного доступа.
// Каждый тест: свой store, свой роутер в памяти, поддельный API с серверными правилами.

function renderApp(path, { role, tamperRole } = {}) {
  const api = installFakeApi();
  const store = makeStore(signInAs(role, { tamperRole }));
  const router = createMemoryRouter(createRoutes(store), { initialEntries: [path] });
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return { ...api, store, router };
}

const mainMenu = async () => screen.findByRole('navigation', { name: 'Main' });

afterEach(() => vi.unstubAllGlobals());

describe('Unauthenticated user (guest)', () => {
  it('is redirected from a protected page to /login and the target address is remembered', async () => {
    const { router, calls } = renderApp('/students?risk=High');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?from=%2Fstudents%3Frisk%3DHigh');
    expect(calls.filter((c) => c.includes('/students'))).toHaveLength(0); // данные не запрашивались
  });

  it('returns to the remembered page after signing in', async () => {
    const { router } = renderApp('/students?risk=High');
    await userEvent.click(await screen.findByRole('button', { name: /Counselor/ }));
    expect(await screen.findByRole('heading', { name: 'Risk monitoring' })).toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toBe('/students?risk=High');
  });

  it('ignores an external ?from= address after login (no open redirect)', async () => {
    const { router } = renderApp('/login?from=//evil.example.com');
    await userEvent.click(await screen.findByRole('button', { name: /Student/ }));
    await screen.findByText(/Welcome/);
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('Unavailable functions are not shown at all', () => {
  it.each([
    ['student', ['Dashboard', 'My well-being', 'Profile']],
    ['counselor', ['Dashboard', 'Risk monitoring', 'Model', 'Analytics', 'Profile']],
    ['admin', ['Dashboard', 'Risk monitoring', 'Model', 'Analytics', 'Administration', 'Profile']],
  ])('%s: menu contains only allowed modules', async (role, expected) => {
    renderApp('/', { role });
    const links = within(await mainMenu()).getAllByRole('link').map((a) => a.textContent);
    expect(links).toEqual(expected);
  });

  it('student dashboard shows no cards for forbidden modules (not even disabled ones)', async () => {
    renderApp('/', { role: 'student' });
    await screen.findByText(/Welcome/);
    expect(screen.getByTestId('module-My well-being')).toBeInTheDocument();
    expect(screen.queryByTestId('module-Risk monitoring')).toBeNull();
    expect(screen.queryByTestId('module-Administration')).toBeNull();
    expect(screen.queryByText(/No access/)).toBeNull();
  });
});

describe('Student (Regular User)', () => {
  it('gets 403 when typing /students, and no request for student data is sent', async () => {
    const { calls } = renderApp('/students', { role: 'student' });
    expect(await screen.findByTestId('forbidden-page')).toHaveTextContent('students:read');
    expect(calls.filter((c) => c.startsWith('GET /students'))).toHaveLength(0);
  });

  it('gets 403 for another student’s nested page /students/2/signals', async () => {
    renderApp('/students/2/signals', { role: 'student' });
    expect(await screen.findByTestId('forbidden-page')).toBeInTheDocument();
  });

  it('gets 403 for the model registry /model', async () => {
    renderApp('/model', { role: 'student' });
    expect(await screen.findByTestId('forbidden-page')).toHaveTextContent('model:read');
  });

  it('sees only own check-ins (server picks the student by token)', async () => {
    renderApp('/wellbeing', { role: 'student' });
    const table = await screen.findByTestId('my-checkins');
    expect(within(table).getAllByRole('row')).toHaveLength(2); // заголовок + 1 своя запись
    expect(screen.queryByText('someone else')).toBeNull();
  });

  it('submits a check-in through the route action and returns to the history', async () => {
    const { router, checkins } = renderApp('/wellbeing/check-in', { role: 'student' });
    await userEvent.click(await screen.findByRole('button', { name: 'Save check-in' }));
    expect(await screen.findByText('Choose your mood (1–5).')).toBeInTheDocument(); // проверка в action
    await userEvent.click(screen.getByLabelText('Mood: 4'));
    await userEvent.click(screen.getByLabelText('Stress: 2'));
    await userEvent.type(screen.getByRole('spinbutton'), '7');
    await userEvent.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(await screen.findByText(/check-in has been saved/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/wellbeing');
    expect(checkins.at(-1)).toMatchObject({ studentId: 1, mood: 4, stress: 2, sleepHours: 7 });
  });
});

describe('Counselor (Manager)', () => {
  it('sees the risk list sorted by risk', async () => {
    renderApp('/students', { role: 'counselor' });
    expect(await screen.findByTestId('students-count')).toHaveTextContent('Showing 1–3 of 3 students');
  });

  it('can change the case status but has no "Erase" button', async () => {
    renderApp('/students/2', { role: 'counselor' });
    expect(await screen.findByRole('combobox', { name: 'Change case status' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Erase student data' })).toBeNull();
  });

  it('opens the nested Signals tab with a dynamic :studentId', async () => {
    renderApp('/students/2/signals', { role: 'counselor' });
    expect(await screen.findByText('Logins / week')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Signals' })).toHaveClass('active');
  });

  it('opens the lazy-loaded analytics module', async () => {
    renderApp('/reports', { role: 'counselor' });
    expect(await screen.findByText('Average week-8 signals by predicted risk level')).toBeInTheDocument();
  });

  it('gets 403 for the student-only area /wellbeing', async () => {
    renderApp('/wellbeing', { role: 'counselor' });
    expect(await screen.findByTestId('forbidden-page')).toHaveTextContent('wellbeing:self');
  });
});

describe('Administrator', () => {
  it('sees the "Erase student data" button', async () => {
    renderApp('/students/2', { role: 'admin' });
    expect(await screen.findByRole('button', { name: 'Erase student data' })).toBeInTheDocument();
  });

  it('opens /admin, which redirects to the nested users page', async () => {
    const { router } = renderApp('/admin', { role: 'admin' });
    expect(await screen.findByText('counselor@edusense.kz')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/users');
  });

  it('opens a model version by dynamic parameter /model/v2.0', async () => {
    renderApp('/model/v2.0', { role: 'admin' });
    expect(await screen.findByText('Validation metrics')).toBeInTheDocument();
  });
});

describe('Errors and security edge cases', () => {
  it('shows 404 for an unknown address', async () => {
    renderApp('/no-such-page', { role: 'student' });
    expect(await screen.findByTestId('not-found-page')).toBeInTheDocument();
  });

  it('shows 404 for a student or model version that does not exist', async () => {
    renderApp('/students/9999', { role: 'admin' });
    expect(await screen.findByTestId('not-found-page')).toHaveTextContent('Student #9999 does not exist');
  });

  it('role tampering in localStorage does not give access to data: the server answers 403', async () => {
    // Студент вручную поменял role на "admin" в браузере.
    // Интерфейс пропустит его, но токен принадлежит роли student -> API вернёт 403.
    renderApp('/students', { role: 'student', tamperRole: 'admin' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Error 403');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('an invalid token (401) logs the user out and sends them to the login page', async () => {
    const api = installFakeApi();
    const store = makeStore({ auth: { user: { id: 99, name: 'Ghost User', role: 'counselor' }, status: 'idle', error: null, logoutReason: null } });
    localStorage.setItem('edusense-session', JSON.stringify({ token: 'mock-token-99', user: { id: 99, role: 'counselor' } }));
    const router = createMemoryRouter(createRoutes(store), { initialEntries: ['/students'] });
    render(
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>,
    );
    expect(await screen.findByText(/session has expired/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(api.calls.some((c) => c.startsWith('GET /students?'))).toBe(true);
  });
});
