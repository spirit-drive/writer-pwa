import Dexie from 'dexie';
import type { Table } from 'dexie';
import type { AppSettings, Book } from '../types/domain';

/**
 * Простой стор: книги хранятся целиком (вся история, все абзацы),
 * настройки и глобальный словарь — в kv-таблице.
 *
 * Для большинства писателей объём данных умещается в IndexedDB без
 * фрагментации по таблицам. При росте можно вынести paragraphs/shots
 * в отдельную таблицу — это сейчас изолировано в repository.ts.
 */
export class WriterDB extends Dexie {
  books!: Table<Book, string>;
  kv!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('writer-pwa');
    this.version(1).stores({
      books: 'id',
      kv: 'key',
    });
  }
}

export const db = new WriterDB();

const SETTINGS_KEY = 'app:settings';
const GLOBAL_DICT_KEY = 'app:globalDictionary';
const SAVE_HASH_KEY_PREFIX = 'shot:saveHash:'; // shot:saveHash:<shotId>

export const defaultSettings: AppSettings = {
  theme: 'light',
  lastOpenedBookId: null,
  lastOpenedSceneId: null,
  languageToolUrl: '',
  languageToolLanguage: 'ru-RU',
};

export const loadSettings = async (): Promise<AppSettings> => {
  const row = await db.kv.get(SETTINGS_KEY);
  if (!row) return defaultSettings;
  return { ...defaultSettings, ...(row.value as Partial<AppSettings>) };
};

export const saveSettings = async (settings: AppSettings): Promise<void> => {
  await db.kv.put({ key: SETTINGS_KEY, value: settings });
};

export const loadGlobalDictionary = async (): Promise<string[]> => {
  const row = await db.kv.get(GLOBAL_DICT_KEY);
  if (!row) return [];
  return (row.value as string[]) ?? [];
};

export const saveGlobalDictionary = async (words: string[]): Promise<void> => {
  await db.kv.put({ key: GLOBAL_DICT_KEY, value: words });
};

/**
 * Save-hash кадра — timestamp последнего пользовательского «Сохранить».
 * Все версии абзацев с timestamp > saveHash считаются несохранёнными
 * и подсвечиваются в gutter'е.
 */
export const loadShotSaveHash = async (shotId: string): Promise<number> => {
  const row = await db.kv.get(SAVE_HASH_KEY_PREFIX + shotId);
  if (!row) return 0;
  return (row.value as number) ?? 0;
};

export const saveShotSaveHash = async (shotId: string, hash: number): Promise<void> => {
  await db.kv.put({ key: SAVE_HASH_KEY_PREFIX + shotId, value: hash });
};

export const loadAllShotSaveHashes = async (): Promise<Record<string, number>> => {
  const rows = await db.kv.where('key').startsWith(SAVE_HASH_KEY_PREFIX).toArray();
  const result: Record<string, number> = {};
  for (const r of rows) {
    const id = r.key.slice(SAVE_HASH_KEY_PREFIX.length);
    result[id] = r.value as number;
  }
  return result;
};
