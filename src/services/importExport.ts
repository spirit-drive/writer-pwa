import { defaultSettings, saveGlobalDictionary, saveSettings } from '../db/database';
import { putBook } from '../db/repository';
import type { AppData, AppSettings, Book } from '../types/domain';
import { useAppStore } from '../store/appStore';

export const buildAppData = (): AppData => {
  const state = useAppStore.getState();
  return {
    version: 1,
    globalDictionary: state.globalDictionary,
    books: state.books,
    settings: state.settings,
  };
};

export const exportToJson = (): string => {
  return JSON.stringify(buildAppData(), null, 2);
};

export const downloadExport = (): void => {
  const json = exportToJson();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `writer-pwa-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export type ImportMode = 'replace' | 'merge';

export const parseAppData = (raw: string): AppData => {
  const data = JSON.parse(raw) as Partial<AppData>;
  if (!data || typeof data !== 'object') throw new Error('Файл не содержит JSON-объект');
  if (data.version !== 1) {
    throw new Error(`Неподдерживаемая версия файла: ${String(data.version ?? 'unknown')}`);
  }
  if (!data.books || typeof data.books !== 'object') {
    throw new Error('В файле нет books');
  }
  return {
    version: 1,
    globalDictionary: data.globalDictionary ?? [],
    books: data.books as Record<string, Book>,
    settings: { ...defaultSettings, ...(data.settings as Partial<AppSettings> | undefined) },
  };
};

export const importAppData = async (data: AppData, mode: ImportMode): Promise<void> => {
  const store = useAppStore.getState();
  if (mode === 'replace') {
    // Полная замена: пишем все книги/настройки/словарь как в файле.
    const newBooks: Record<string, Book> = { ...data.books };
    const order = Object.keys(newBooks);
    for (const id of order) await putBook(newBooks[id]);
    await saveGlobalDictionary(data.globalDictionary);
    await saveSettings(data.settings);
    useAppStore.setState({
      books: newBooks,
      bookOrder: order,
      globalDictionary: data.globalDictionary,
      settings: data.settings,
      selectedBookId: order[0] ?? null,
      selectedSceneId: null,
    });
    return;
  }

  // Merge: книги добавляем, при коллизии id — заменяем целиком.
  const merged: Record<string, Book> = { ...store.books };
  const order = [...store.bookOrder];
  for (const id of Object.keys(data.books)) {
    merged[id] = data.books[id];
    if (!order.includes(id)) order.push(id);
    await putBook(data.books[id]);
  }
  const dict = Array.from(new Set([...store.globalDictionary, ...data.globalDictionary])).sort();
  await saveGlobalDictionary(dict);
  useAppStore.setState({
    books: merged,
    bookOrder: order,
    globalDictionary: dict,
  });
};
