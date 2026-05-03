import { create } from 'zustand';
import {
  defaultSettings,
  loadAllShotSaveHashes,
  loadGlobalDictionary,
  loadSettings,
  saveGlobalDictionary,
  saveSettings,
  saveShotSaveHash,
} from '../db/database';
import { listBooks, putBook } from '../db/repository';
import type {
  AppSettings,
  Block,
  Book,
  EntityKind,
  Paragraph,
  Shot,
} from '../types/domain';
import { current, initVersion, pushVersion } from '../utils/dataItem';
import { createBlock, createBook, createShot } from '../utils/factories';

type EntityRefArc = { kind: 'arc'; id: string };
type EntityRefChapter = { kind: 'chapter'; id: string };
type EntityRefScene = { kind: 'scene'; id: string };
type EntityRefShot = { kind: 'shot'; id: string };
type EntityRefBook = { kind: 'book' };
export type EntityRef =
  | EntityRefBook
  | EntityRefArc
  | EntityRefChapter
  | EntityRefScene
  | EntityRefShot;

export type AppState = {
  ready: boolean;
  settings: AppSettings;
  books: Record<string, Book>;
  bookOrder: string[];
  globalDictionary: string[];
  /** shotId -> save-hash (timestamp последней точки сохранения) */
  shotSaveHashes: Record<string, number>;
  /** shotId -> tick, инкрементируется при программных изменениях (rollback и т.п.),
   *  чтобы редактор знал, когда нужно сбросить контент. */
  shotResetTicks: Record<string, number>;
  selectedBookId: string | null;
  selectedSceneId: string | null;
  expandedShotIds: Record<string, boolean>;

  init: () => Promise<void>;

  // === Selection ===
  selectBook: (bookId: string | null) => void;
  selectScene: (sceneId: string | null) => void;
  toggleShotExpanded: (shotId: string) => void;
  setShotExpanded: (shotId: string, expanded: boolean) => void;

  // === Books ===
  createBook: (name?: string) => Promise<string>;
  importBook: (book: Book) => Promise<void>;

  // === Block CRUD: arc/chapter/scene ===
  createArc: (bookId: string, name?: string) => string;
  createChapter: (bookId: string, arcId: string, name?: string) => string;
  createScene: (bookId: string, chapterId: string, name?: string) => string;
  createShot: (bookId: string, sceneId: string, name?: string) => string;

  renameEntity: (bookId: string, ref: EntityRef, name: string) => void;
  setEntityDesc: (bookId: string, ref: EntityRef, desc: string) => void;
  setEntityDeleted: (bookId: string, ref: EntityRef, deleted: boolean) => void;

  // === Paragraphs / Shot body ===
  updateShotParagraphs: (
    bookId: string,
    shotId: string,
    paragraphs: Paragraph[],
    bodyHtml: string,
  ) => void;
  setShotTargetLength: (bookId: string, shotId: string, targetLength: number) => void;
  saveShotCheckpoint: (shotId: string) => Promise<void>;
  rollbackParagraph: (bookId: string, shotId: string, paragraphId: string) => void;

  // === Dictionaries ===
  addToGlobalDictionary: (word: string) => Promise<void>;
  addToBookDictionary: (bookId: string, word: string) => void;

  // === Settings ===
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;

  // === Persistence (manual flush) ===
  persistBook: (bookId: string) => Promise<void>;
};

const sortedDedupe = (xs: string[]): string[] => Array.from(new Set(xs)).sort();

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  settings: defaultSettings,
  books: {},
  bookOrder: [],
  globalDictionary: [],
  shotSaveHashes: {},
  shotResetTicks: {},
  selectedBookId: null,
  selectedSceneId: null,
  expandedShotIds: {},

  init: async () => {
    const [settings, books, dict, hashes] = await Promise.all([
      loadSettings(),
      listBooks(),
      loadGlobalDictionary(),
      loadAllShotSaveHashes(),
    ]);
    const bookMap: Record<string, Book> = {};
    const order: string[] = [];
    for (const b of books) {
      bookMap[b.id] = b;
      order.push(b.id);
    }
    let selectedBookId = settings.lastOpenedBookId;
    if (selectedBookId && !bookMap[selectedBookId]) selectedBookId = null;
    if (!selectedBookId && order.length > 0) selectedBookId = order[0];

    let selectedSceneId = settings.lastOpenedSceneId;
    if (selectedSceneId && selectedBookId) {
      const book = bookMap[selectedBookId];
      if (!book.entities.scenes[selectedSceneId]) selectedSceneId = null;
    }

    set({
      ready: true,
      settings,
      books: bookMap,
      bookOrder: order,
      globalDictionary: dict,
      shotSaveHashes: hashes,
      selectedBookId,
      selectedSceneId,
    });
  },

  selectBook: (bookId) => {
    set({ selectedBookId: bookId, selectedSceneId: null });
    void get().updateSettings({ lastOpenedBookId: bookId, lastOpenedSceneId: null });
  },
  selectScene: (sceneId) => {
    set({ selectedSceneId: sceneId });
    void get().updateSettings({ lastOpenedSceneId: sceneId });
  },
  toggleShotExpanded: (shotId) => {
    set((s) => ({ expandedShotIds: { ...s.expandedShotIds, [shotId]: !s.expandedShotIds[shotId] } }));
  },
  setShotExpanded: (shotId, expanded) => {
    set((s) => ({ expandedShotIds: { ...s.expandedShotIds, [shotId]: expanded } }));
  },

  createBook: async (name = 'Новая книга') => {
    const book = createBook(name);
    set((s) => ({
      books: { ...s.books, [book.id]: book },
      bookOrder: [...s.bookOrder, book.id],
      selectedBookId: book.id,
      selectedSceneId: null,
    }));
    await putBook(book);
    await get().updateSettings({ lastOpenedBookId: book.id });
    return book.id;
  },

  importBook: async (book) => {
    set((s) => ({
      books: { ...s.books, [book.id]: book },
      bookOrder: s.bookOrder.includes(book.id) ? s.bookOrder : [...s.bookOrder, book.id],
    }));
    await putBook(book);
  },

  createArc: (bookId, name = 'Новая арка') => {
    const book = get().books[bookId];
    if (!book) return '';
    const arc = createBlock(name);
    const newBook: Book = {
      ...book,
      arcOrder: pushVersion(book.arcOrder, [...current(book.arcOrder, []), arc.id]),
      entities: {
        ...book.entities,
        arcs: { ...book.entities.arcs, [arc.id]: arc },
      },
    };
    set((s) => ({ books: { ...s.books, [bookId]: newBook } }));
    void get().persistBook(bookId);
    return arc.id;
  },

  createChapter: (bookId, arcId, name = 'Новая глава') => {
    const book = get().books[bookId];
    if (!book) return '';
    const arc = book.entities.arcs[arcId];
    if (!arc) return '';
    const chapter = createBlock(name);
    const newArc: Block = {
      ...arc,
      childIds: pushVersion(arc.childIds, [...current(arc.childIds, []), chapter.id]),
    };
    const newBook: Book = {
      ...book,
      entities: {
        ...book.entities,
        arcs: { ...book.entities.arcs, [arcId]: newArc },
        chapters: { ...book.entities.chapters, [chapter.id]: chapter },
      },
    };
    set((s) => ({ books: { ...s.books, [bookId]: newBook } }));
    void get().persistBook(bookId);
    return chapter.id;
  },

  createScene: (bookId, chapterId, name = 'Новая сцена') => {
    const book = get().books[bookId];
    if (!book) return '';
    const chapter = book.entities.chapters[chapterId];
    if (!chapter) return '';
    const scene = createBlock(name);
    const newChapter: Block = {
      ...chapter,
      childIds: pushVersion(chapter.childIds, [...current(chapter.childIds, []), scene.id]),
    };
    const newBook: Book = {
      ...book,
      entities: {
        ...book.entities,
        chapters: { ...book.entities.chapters, [chapterId]: newChapter },
        scenes: { ...book.entities.scenes, [scene.id]: scene },
      },
    };
    set((s) => ({ books: { ...s.books, [bookId]: newBook } }));
    void get().persistBook(bookId);
    return scene.id;
  },

  createShot: (bookId, sceneId, name = 'Новый кадр') => {
    const book = get().books[bookId];
    if (!book) return '';
    const scene = book.entities.scenes[sceneId];
    if (!scene) return '';
    const shot = createShot(name);
    const newScene: Block = {
      ...scene,
      childIds: pushVersion(scene.childIds, [...current(scene.childIds, []), shot.id]),
    };
    const newBook: Book = {
      ...book,
      entities: {
        ...book.entities,
        scenes: { ...book.entities.scenes, [sceneId]: newScene },
        shots: { ...book.entities.shots, [shot.id]: shot },
      },
    };
    set((s) => ({
      books: { ...s.books, [bookId]: newBook },
      expandedShotIds: { ...s.expandedShotIds, [shot.id]: true },
    }));
    void get().persistBook(bookId);
    return shot.id;
  },

  renameEntity: (bookId, ref, name) => {
    mutateEntity(bookId, ref, set, get, (block) => ({
      ...block,
      name: pushVersion(block.name, name),
    }));
  },

  setEntityDesc: (bookId, ref, desc) => {
    mutateEntity(bookId, ref, set, get, (block) => ({
      ...block,
      desc: pushVersion(block.desc, desc),
    }));
  },

  setEntityDeleted: (bookId, ref, deleted) => {
    mutateEntity(bookId, ref, set, get, (block) => ({
      ...block,
      isDeleted: pushVersion(block.isDeleted, deleted),
    }));
  },

  updateShotParagraphs: (bookId, shotId, paragraphs, bodyHtml) => {
    const book = get().books[bookId];
    if (!book) return;
    const shot = book.entities.shots[shotId];
    if (!shot) return;

    // Сливаем входящие абзацы с историей. Каждый входящий абзац может:
    //  - совпадать с существующим (по id) → пушим новую версию контента, если изменился
    //  - быть новым → создаём новую запись с initVersion
    const oldById = new Map(shot.paragraphs.map((p) => [p.id, p]));
    const incomingIds = new Set(paragraphs.map((p) => p.id));
    const merged: Paragraph[] = paragraphs.map((p, idx) => {
      const old = oldById.get(p.id);
      if (!old) {
        return {
          id: p.id,
          index: idx,
          content: initVersion(current(p.content, '')),
          isDeleted: initVersion(false),
        };
      }
      const newContent = current(p.content, '');
      return {
        ...old,
        index: idx,
        content: pushVersion(old.content, newContent),
        isDeleted:
          current(old.isDeleted, false)
            ? pushVersion(old.isDeleted, false)
            : old.isDeleted,
      };
    });

    // Параграфы, которых больше нет в редакторе — помечаем как удалённые,
    // но НЕ выкидываем из массива, чтобы сохранить историю.
    for (const old of shot.paragraphs) {
      if (!incomingIds.has(old.id) && !current(old.isDeleted, false)) {
        merged.push({
          ...old,
          isDeleted: pushVersion(old.isDeleted, true),
        });
      } else if (!incomingIds.has(old.id)) {
        merged.push(old);
      }
    }

    const newShot: Shot = {
      ...shot,
      paragraphs: merged,
      bodyHtml: pushVersion(shot.bodyHtml, bodyHtml),
    };
    const newBook: Book = {
      ...book,
      entities: { ...book.entities, shots: { ...book.entities.shots, [shotId]: newShot } },
    };
    set((s) => ({ books: { ...s.books, [bookId]: newBook } }));
    void get().persistBook(bookId);
  },

  setShotTargetLength: (bookId, shotId, targetLength) => {
    const book = get().books[bookId];
    if (!book) return;
    const shot = book.entities.shots[shotId];
    if (!shot) return;
    const newShot: Shot = { ...shot, targetLength };
    const newBook: Book = {
      ...book,
      entities: { ...book.entities, shots: { ...book.entities.shots, [shotId]: newShot } },
    };
    set((s) => ({ books: { ...s.books, [bookId]: newBook } }));
    void get().persistBook(bookId);
  },

  saveShotCheckpoint: async (shotId) => {
    const ts = Date.now();
    set((s) => ({ shotSaveHashes: { ...s.shotSaveHashes, [shotId]: ts } }));
    await saveShotSaveHash(shotId, ts);
  },

  rollbackParagraph: (bookId, shotId, paragraphId) => {
    const book = get().books[bookId];
    if (!book) return;
    const shot = book.entities.shots[shotId];
    if (!shot) return;
    const saveHash = get().shotSaveHashes[shotId] ?? 0;

    const updated = shot.paragraphs.map((p) => {
      if (p.id !== paragraphId) return p;
      const before = p.content.filter((c) => c.timestamp <= saveHash);
      if (before.length === 0) {
        // абзац был добавлен после сохранения → удаляем
        return { ...p, isDeleted: pushVersion(p.isDeleted, true) };
      }
      const restored = before[before.length - 1].value;
      return {
        ...p,
        content: pushVersion(p.content, restored),
        isDeleted: current(p.isDeleted, false)
          ? pushVersion(p.isDeleted, false)
          : p.isDeleted,
      };
    });
    const newShot: Shot = { ...shot, paragraphs: updated };
    const newBook: Book = {
      ...book,
      entities: { ...book.entities, shots: { ...book.entities.shots, [shotId]: newShot } },
    };
    set((s) => ({
      books: { ...s.books, [bookId]: newBook },
      shotResetTicks: {
        ...s.shotResetTicks,
        [shotId]: (s.shotResetTicks[shotId] ?? 0) + 1,
      },
    }));
    void get().persistBook(bookId);
  },

  addToGlobalDictionary: async (word) => {
    const next = sortedDedupe([...get().globalDictionary, word]);
    set({ globalDictionary: next });
    await saveGlobalDictionary(next);
  },

  addToBookDictionary: (bookId, word) => {
    const book = get().books[bookId];
    if (!book) return;
    const next: Book = { ...book, dictionary: sortedDedupe([...book.dictionary, word]) };
    set((s) => ({ books: { ...s.books, [bookId]: next } }));
    void get().persistBook(bookId);
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await saveSettings(next);
  },

  persistBook: async (bookId) => {
    const book = get().books[bookId];
    if (!book) return;
    await putBook(book);
  },
}));

const mutateEntity = (
  bookId: string,
  ref: EntityRef,
  set: (fn: (s: AppState) => Partial<AppState>) => void,
  get: () => AppState,
  mutator: (block: Block) => Block,
) => {
  const book = get().books[bookId];
  if (!book) return;
  if (ref.kind === 'book') {
    const next: Book = {
      ...book,
      ...mutateBookFields(book, mutator),
    };
    set((s) => ({ books: { ...s.books, [bookId]: next } }));
    void get().persistBook(bookId);
    return;
  }

  const collectionKey: keyof Book['entities'] =
    ref.kind === 'arc' ? 'arcs' : ref.kind === 'chapter' ? 'chapters' : ref.kind === 'scene' ? 'scenes' : 'shots';
  const collection = book.entities[collectionKey];
  const target = collection[ref.id];
  if (!target) return;
  const updated = mutator(target as Block) as typeof target;
  const next: Book = {
    ...book,
    entities: {
      ...book.entities,
      [collectionKey]: { ...collection, [ref.id]: updated },
    },
  };
  set((s) => ({ books: { ...s.books, [bookId]: next } }));
  void get().persistBook(bookId);
};

const mutateBookFields = (book: Book, mutator: (block: Block) => Block): Partial<Book> => {
  // У Book нет childIds — но есть name/desc/isDeleted, которые совпадают с Block по форме.
  // Для арок книга использует arcOrder, его не трогаем.
  const fakeBlock: Block = {
    id: book.id,
    name: book.name,
    desc: book.desc,
    isDeleted: book.isDeleted,
    childIds: book.arcOrder,
  };
  const updated = mutator(fakeBlock);
  return {
    name: updated.name,
    desc: updated.desc,
    isDeleted: updated.isDeleted,
    // arcOrder не должен меняться через rename/desc/isDeleted — оставляем
  };
};

export type { EntityKind };
