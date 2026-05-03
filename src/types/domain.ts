// ===== Доменные типы — основа схемы для писательского PWA =====

/**
 * Любая «версионируемая» ячейка данных. Хранит значение, момент времени
 * и (на будущее) идентификатор автора. Используем число (Date.now()) —
 * легко сортировать, дёшево сравнивать.
 */
export type DataItem<T> = {
  value: T;
  timestamp: number;
  authorId?: string;
};

/**
 * Базовый элемент с историей метаданных. Книга, арка, глава и сцена —
 * все они block'и, которые отличаются только глубиной в иерархии и
 * содержимым children.
 */
export type Block = {
  id: string;
  name: DataItem<string>[];
  desc: DataItem<string>[];
  /** История статуса удаления — последний элемент задаёт текущее состояние. */
  isDeleted: DataItem<boolean>[];
  /** Список ID детей в нужном порядке. Хранится как версионированная история — позволяет восстановить прошлый порядок и состав. */
  childIds: DataItem<string[]>[];
};

/**
 * Один абзац внутри кадра — отдельный объект с собственной историей
 * содержимого. Это позволяет привязать diff-индикаторы к конкретному
 * абзацу и быстро сделать rollback одного абзаца.
 */
export type Paragraph = {
  id: string;
  /** История изменений текста абзаца. Считается как plain text — форматирование живёт отдельно (см. ShotBody.html). */
  content: DataItem<string>[];
  /** Порядковый номер для отображения. Не уникален — пересчитывается при сохранении. */
  index: number;
  /** История статуса удаления абзаца внутри кадра. */
  isDeleted: DataItem<boolean>[];
};

/** Результаты лингвистического анализа кадра. */
export type CheckResults = {
  lastSpellingCheck: number;
  /** Результаты сенсорики, аллитерации и т.п. — структуру задаёт services/analysis.ts. */
  aiAnalysis: AiAnalysisResult | null;
};

/** Структурированный результат AI/правил-анализа кадра. */
export type AiAnalysisResult = {
  generatedAt: number;
  sensory: SensoryHits;
  alliteration: AlliterationHit[];
  dynamics: DynamicsScore;
};

export type SensoryHits = {
  sight: number;
  hearing: number;
  smell: number;
  taste: number;
  touch: number;
  total: number;
};

export type AlliterationHit = {
  paragraphId: string;
  consonant: string;
  count: number;
  excerpt: string;
};

export type DynamicsScore = {
  /** Доля глаголов от всех слов (0..1). */
  verbsRatio: number;
  /** Доля прилагательных. */
  adjectivesRatio: number;
  /** Эвристическая оценка времени глаголов: 'past' | 'present' | 'mixed'. */
  tense: 'past' | 'present' | 'mixed' | 'unknown';
};

/**
 * Кадр (Shot) — атомарная единица текста. Помимо метаданных Block содержит
 * абзацы (с собственной историей), HTML-форматированное представление
 * текста (последний сохранённый снимок) и цель по знакам.
 */
export type Shot = Block & {
  /** Цель в знаках. Если фактическое количество отличается больше, чем на 10 — индикатор красный. */
  targetLength: number;
  /** Структурированные абзацы кадра в порядке индекса. */
  paragraphs: Paragraph[];
  /** Последняя «сохранённая» версия HTML-форматирования (для TipTap и копирования с форматированием). */
  bodyHtml: DataItem<string>[];
  /** Результаты автопроверок. */
  checkResults?: CheckResults;
};

/**
 * Книга — корень. Содержит словари, набор сущностей всех уровней
 * и их древовидные связи (через childIds внутри Block).
 */
export type Book = {
  id: string;
  name: DataItem<string>[];
  desc: DataItem<string>[];
  /** Словарь книги — слова, считающиеся правильными именно в этой книге. */
  dictionary: string[];
  /** Корневой порядок арок. Главы/сцены/кадры лежат внутри родителей через childIds. */
  arcOrder: DataItem<string[]>[];
  /** История удаления самой книги. */
  isDeleted: DataItem<boolean>[];
  entities: {
    arcs: Record<string, Block>;
    chapters: Record<string, Block>;
    scenes: Record<string, Block>;
    shots: Record<string, Shot>;
  };
};

export type AppSettings = {
  theme: 'light' | 'dark';
  lastOpenedBookId: string | null;
  lastOpenedSceneId: string | null;
  /** Кастомный URL LanguageTool (self-hosted). Пустая строка → используется api.languagetool.org. */
  languageToolUrl: string;
  /** Язык проверки орфографии. */
  languageToolLanguage: string;
};

/**
 * Полный snapshot приложения для импорта/экспорта в JSON.
 * Хранит абсолютно всё: книги со всей историей, глобальный словарь, настройки.
 */
export type AppData = {
  version: 1;
  globalDictionary: string[];
  books: Record<string, Book>;
  settings: AppSettings;
};

export type EntityKind = 'book' | 'arc' | 'chapter' | 'scene' | 'shot';
