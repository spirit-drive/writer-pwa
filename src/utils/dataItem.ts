import type { DataItem } from '../types/domain';

/** Текущее значение поля с историей — последний пушенный элемент. Возвращает fallback, если истории нет. */
export const current = <T>(items: DataItem<T>[] | undefined, fallback: T): T => {
  if (!items || items.length === 0) return fallback;
  return items[items.length - 1].value;
};

/** Опциональный текущий элемент (метаданные). */
export const currentItem = <T>(items: DataItem<T>[] | undefined): DataItem<T> | null => {
  if (!items || items.length === 0) return null;
  return items[items.length - 1];
};

/** Добавить новую версию в историю. Не создаёт пустую запись, если значение совпадает с текущим. */
export const pushVersion = <T>(
  items: DataItem<T>[],
  value: T,
  authorId?: string,
): DataItem<T>[] => {
  const last = items[items.length - 1];
  if (last && deepEq(last.value, value)) return items;
  return [...items, { value, timestamp: Date.now(), authorId }];
};

/** Создать новую историю с одним элементом. */
export const initVersion = <T>(value: T, authorId?: string): DataItem<T>[] => [
  { value, timestamp: Date.now(), authorId },
];

const deepEq = <T>(a: T, b: T): boolean => {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEq(a[i], b[i])) return false;
    return true;
  }
  return false;
};
