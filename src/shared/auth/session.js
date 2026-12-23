// Сессия (токен и пользователь) в localStorage: после перезагрузки страницы
// пользователь остаётся в системе.
const KEY = 'edusense-session';

export const session = {
  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? null;
    } catch {
      return null;
    }
  },
  save(value) {
    try {
      localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      // localStorage недоступен — сессия просто не запомнится
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  },
};
