import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '../../../app/store';
import { dispatchWithAbort } from '../../../shared/router/guards';
import { fetchStudents, selectStudentList } from './studentsSlice';
import { DEFAULT_QUERY, queryKey } from './query';

// Тесты асинхронной логики: состояния загрузки, гонки ответов (race conditions),
// отмена и защита от лишних запросов.

// Управляемый fetch: каждый запрос ждёт, пока тест сам не вызовет respond().
function controllableFetch() {
  const pending = [];
  const fetchMock = vi.fn(
    (input, init) =>
      new Promise((resolve, reject) => {
        const url = new URL(input);
        const entry = {
          q: url.searchParams.get('q') ?? '',
          respond: (items) =>
            resolve(new Response(JSON.stringify(items), { status: 200, headers: { 'X-Total-Count': String(items.length) } })),
          fail: (status) => resolve(new Response(JSON.stringify({ message: 'Server error' }), { status })),
          aborted: false,
        };
        init.signal?.addEventListener('abort', () => {
          entry.aborted = true;
          reject(new DOMException('Aborted', 'AbortError'));
        });
        pending.push(entry);
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, pending };
}

const query = (q) => ({ ...DEFAULT_QUERY, q });
const student = (id, name) => ({ id, name, email: '', faculty: 'Data Science', year: 1, city: '', status: 'Active', gpa: 3 });
const flush = () => new Promise((r) => setTimeout(r, 0));
const fakeRequest = () => {
  const controller = new AbortController();
  return { request: { signal: controller.signal }, abort: () => controller.abort() };
};

afterEach(() => vi.unstubAllGlobals());

describe('fetchStudents: loading -> success / error', () => {
  it('goes through loading and then succeeded', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const promise = store.dispatch(fetchStudents(query('ali')));
    expect(selectStudentList(store.getState(), queryKey(query('ali'))).status).toBe('loading');
    pending[0].respond([student(1, 'Ali')]);
    await promise;
    const list = selectStudentList(store.getState(), queryKey(query('ali')));
    expect(list.status).toBe('succeeded');
    expect(list.items).toHaveLength(1);
  });

  it('stores the HTTP status of an error', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const promise = store.dispatch(fetchStudents(query('x')));
    pending[0].fail(500);
    await promise;
    const list = selectStudentList(store.getState(), queryKey(query('x')));
    expect(list.status).toBe('failed');
    expect(list.error).toEqual({ status: 500, message: 'Server error' });
  });
});

describe('race conditions', () => {
  it('a late response to an OLD query cannot overwrite the result of a NEW query', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const first = store.dispatch(fetchStudents(query('a')));
    const second = store.dispatch(fetchStudents(query('al')));

    // Ответы приходят в обратном порядке: сначала новый, потом старый
    pending[1].respond([student(2, 'Ali')]);
    await second;
    pending[0].respond([student(1, 'Aidana'), student(3, 'Asel')]);
    await first;

    const state = store.getState();
    expect(selectStudentList(state, queryKey(query('al'))).items.map((s) => s.name)).toEqual(['Ali']);
    expect(selectStudentList(state, queryKey(query('a'))).items).toHaveLength(2); // записан под СВОИМ ключом
  });

  it('a repeated request for the same key: only the latest requestId is accepted', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const older = store.dispatch(fetchStudents(query('b')));
    const newer = store.dispatch(fetchStudents(query('b')));
    pending[1].respond([student(5, 'Newest')]);
    await newer;
    pending[0].respond([student(4, 'Stale')]);
    await older;
    expect(selectStudentList(store.getState(), queryKey(query('b'))).items[0].name).toBe('Newest');
  });

  it('an aborted request is really cancelled (fetch signal) and leaves no error', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const promise = store.dispatch(fetchStudents(query('c')));
    promise.abort();
    await promise;
    expect(pending[0].aborted).toBe(true);
    const list = selectStudentList(store.getState(), queryKey(query('c')));
    expect(list.status).toBe('idle');
    expect(list.error).toBeNull();
  });
});

describe('redundant requests', () => {
  it('a fresh cached result is reused: no second HTTP request', async () => {
    const { fetchMock, pending } = controllableFetch();
    const store = makeStore();
    const first = store.dispatch(fetchStudents(query('d')));
    pending[0].respond([student(1, 'Dana')]);
    await first;
    await store.dispatch(fetchStudents(query('d')));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('two loaders asking for the same data share ONE request', async () => {
    const { fetchMock, pending } = controllableFetch();
    const store = makeStore();
    const a = fakeRequest();
    const b = fakeRequest();
    const p1 = dispatchWithAbort(store, a.request, fetchStudents, query('e'));
    const p2 = dispatchWithAbort(store, b.request, fetchStudents, query('e'));
    expect(p1).toBe(p2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    pending[0].respond([]);
    await p1;
  });

  it('the shared request is cancelled only when NO loader needs it anymore', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const a = fakeRequest();
    const b = fakeRequest();
    dispatchWithAbort(store, a.request, fetchStudents, query('f'));
    dispatchWithAbort(store, b.request, fetchStudents, query('f'));
    a.abort();
    await flush();
    expect(pending[0].aborted).toBe(false); // второй loader всё ещё ждёт
    b.abort();
    await flush();
    expect(pending[0].aborted).toBe(true);
  });

  it('navigation cancels the request of the page the user has left', async () => {
    const { pending } = controllableFetch();
    const store = makeStore();
    const nav = fakeRequest();
    const promise = dispatchWithAbort(store, nav.request, fetchStudents, query('g'));
    nav.abort(); // пользователь ушёл раньше, чем пришёл ответ
    const result = await promise;
    expect(pending[0].aborted).toBe(true);
    expect(result.meta.aborted).toBe(true);
  });
});
