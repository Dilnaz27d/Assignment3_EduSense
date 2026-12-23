import { useEffect, useState } from 'react';

// Возвращает значение с задержкой: обновляется, только когда value
// не менялось delay миллисекунд. Используется для поиска: пока пользователь
// печатает, запрос к API не отправляется.
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
