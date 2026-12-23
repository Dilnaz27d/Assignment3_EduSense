import { data, redirect } from 'react-router-dom';
import { can } from '../auth/permissions';

// ЗАЩИТА МАРШРУТОВ НА УРОВНЕ LOADER.
//
// Loader выполняется ДО рендера страницы, поэтому проверка здесь не даёт
// неавторизованному пользователю даже отправить запрос за данными.
//   нет входа  -> redirect на /login?from=<куда шёл пользователь>
//   нет права  -> ответ 403, его показывает errorElement (страница Forbidden)

export function requireAccess(store, request, permission) {
  const user = store.getState().auth.user;
  if (!user) {
    const url = new URL(request.url);
    throw redirect(`/login?from=${encodeURIComponent(url.pathname + url.search)}`);
  }
  if (permission && !can(user.role, permission)) {
    throw data({ permission }, { status: 403, statusText: 'Forbidden' });
  }
  return user;
}

// Обёртка: сначала проверка доступа, потом сам loader.
export function withAccess(store, permission, loader) {
  return (args) => {
    requireAccess(store, args.request, permission);
    return loader ? loader(args) : null;
  };
}

// Запускает thunk из loader и связывает его отмену с навигацией.
//
// 1) Отмена: если пользователь ушёл со страницы или изменил фильтр раньше,
//    чем пришёл ответ, роутер отменяет request.signal -> мы отменяем thunk ->
//    fetch прерывается, лишний ответ не обрабатывается.
// 2) Дедупликация: если тот же thunk с тем же аргументом уже выполняется,
//    второй loader не отправляет новый запрос, а ждёт уже идущий.
//    Запрос отменяется, только когда он не нужен НИ ОДНОМУ ожидающему loader'у.
const inflightByStore = new WeakMap();

export function dispatchWithAbort(store, request, thunk, arg) {
  if (!inflightByStore.has(store)) inflightByStore.set(store, new Map());
  const inflight = inflightByStore.get(store);
  const key = `${thunk.typePrefix}:${JSON.stringify(arg ?? null)}`;

  let entry = inflight.get(key);
  if (!entry) {
    entry = { promise: store.dispatch(thunk(arg)), waiters: 0 };
    inflight.set(key, entry);
    const created = entry;
    created.promise.finally(() => {
      if (inflight.get(key) === created) inflight.delete(key);
    });
  }

  const current = entry;
  current.waiters += 1;
  request.signal.addEventListener(
    'abort',
    () => {
      current.waiters -= 1;
      if (current.waiters === 0) {
        if (inflight.get(key) === current) inflight.delete(key);
        current.promise.abort();
      }
    },
    { once: true },
  );
  return current.promise;
}
