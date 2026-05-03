import { useState } from 'react';
import { useAppStore, type EntityRef } from '../store/appStore';
import type { Block, Book } from '../types/domain';
import { current } from '../utils/dataItem';
import { HistoryModal } from './HistoryModal';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onOpenReader: (chapterId: string) => void;
};

export const Sidebar = ({ isOpen, onClose, onOpenReader }: Props) => {
  const books = useAppStore((s) => s.books);
  const bookOrder = useAppStore((s) => s.bookOrder);
  const selectedBookId = useAppStore((s) => s.selectedBookId);
  const selectBook = useAppStore((s) => s.selectBook);
  const createBook = useAppStore((s) => s.createBook);

  const book = selectedBookId ? books[selectedBookId] : null;

  return (
    <aside className={`sidebar${isOpen ? ' is-open' : ''}`} aria-hidden={!isOpen}>
      <div className="sidebar-section">
        <h3>
          <span>Книги</span>
          <button
            className="icon-btn"
            aria-label="Создать книгу"
            title="Создать книгу"
            onClick={() => {
              void createBook('Новая книга');
              onClose();
            }}
          >
            ＋
          </button>
        </h3>
        <select
          value={selectedBookId ?? ''}
          onChange={(e) => selectBook(e.target.value || null)}
        >
          <option value="" disabled>
            Выберите книгу
          </option>
          {bookOrder.map((id) => {
            const b = books[id];
            if (!b) return null;
            const deleted = current(b.isDeleted, false);
            return (
              <option key={id} value={id}>
                {(deleted ? '🗑 ' : '') + (current(b.name, '(без названия)') || '(без названия)')}
              </option>
            );
          })}
        </select>
      </div>

      {book && (
        <BookTree book={book} onPickScene={onClose} onOpenReader={onOpenReader} />
      )}
    </aside>
  );
};

const BookTree = ({
  book,
  onPickScene,
  onOpenReader,
}: {
  book: Book;
  onPickScene: () => void;
  onOpenReader: (chapterId: string) => void;
}) => {
  const createArc = useAppStore((s) => s.createArc);
  const arcs = current(book.arcOrder, []);
  const [historyRef, setHistoryRef] = useState<EntityRef | null>(null);

  return (
    <>
      <div className="sidebar-section">
        <h3>
          <span>{current(book.name, '')}</span>
          <span style={{ display: 'inline-flex', gap: 4 }}>
            <button
              className="icon-btn"
              aria-label="История книги (корзина)"
              title="История / корзина"
              onClick={() => setHistoryRef({ kind: 'book' })}
            >
              ⏱
            </button>
            <button
              className="icon-btn"
              aria-label="Создать арку"
              title="Создать арку"
              onClick={() => createArc(book.id, 'Новая арка')}
            >
              ＋
            </button>
          </span>
        </h3>
      </div>
      <div className="sidebar-tree">
        {arcs
          .map((id) => book.entities.arcs[id])
          .filter((a): a is Block => Boolean(a))
          .filter((a) => !current(a.isDeleted, false))
          .map((arc) => (
            <ArcNode
              key={arc.id}
              book={book}
              arc={arc}
              onPickScene={onPickScene}
              onOpenReader={onOpenReader}
              onOpenHistory={(ref) => setHistoryRef(ref)}
            />
          ))}
        {arcs.length === 0 && (
          <p style={{ padding: 12, color: 'var(--color-text-dim)', fontSize: 14 }}>
            Создайте первую арку, чтобы появились главы.
          </p>
        )}
      </div>

      {historyRef && (
        <HistoryModal
          bookId={book.id}
          ref_={historyRef}
          onClose={() => setHistoryRef(null)}
        />
      )}
    </>
  );
};

const ArcNode = ({
  book,
  arc,
  onPickScene,
  onOpenReader,
  onOpenHistory,
}: {
  book: Book;
  arc: Block;
  onPickScene: () => void;
  onOpenReader: (chapterId: string) => void;
  onOpenHistory: (ref: EntityRef) => void;
}) => {
  const [expanded, setExpanded] = useState(true);
  const createChapter = useAppStore((s) => s.createChapter);
  const renameEntity = useAppStore((s) => s.renameEntity);
  const setEntityDeleted = useAppStore((s) => s.setEntityDeleted);
  const childIds = current(arc.childIds, []);
  const chapters = childIds
    .map((id) => book.entities.chapters[id])
    .filter((c): c is Block => Boolean(c))
    .filter((c) => !current(c.isDeleted, false));

  return (
    <div>
      <div className="tree-row">
        <button className="toggle" onClick={() => setExpanded((v) => !v)}>
          {expanded ? '▾' : '▸'}
        </button>
        <button
          className="label"
          onDoubleClick={() => {
            const name = prompt('Новое имя арки', current(arc.name, ''));
            if (name !== null) renameEntity(book.id, { kind: 'arc', id: arc.id }, name);
          }}
          onClick={() => setExpanded((v) => !v)}
        >
          📚 {current(arc.name, '')}
        </button>
        <span className="actions">
          <button
            title="История"
            aria-label="История"
            onClick={() => onOpenHistory({ kind: 'arc', id: arc.id })}
          >
            ⏱
          </button>
          <button
            title="Глава"
            aria-label="Создать главу"
            onClick={() => createChapter(book.id, arc.id, 'Новая глава')}
          >
            ＋
          </button>
          <button
            title="Удалить"
            aria-label="Удалить арку"
            onClick={() => {
              if (confirm('Удалить арку? Её можно будет восстановить из истории книги.')) {
                setEntityDeleted(book.id, { kind: 'arc', id: arc.id }, true);
              }
            }}
          >
            🗑
          </button>
        </span>
      </div>
      {expanded && (
        <div className="tree-children">
          {chapters.map((chapter) => (
            <ChapterNode
              key={chapter.id}
              book={book}
              chapter={chapter}
              onPickScene={onPickScene}
              onOpenReader={onOpenReader}
              onOpenHistory={onOpenHistory}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const ChapterNode = ({
  book,
  chapter,
  onPickScene,
  onOpenReader,
  onOpenHistory,
}: {
  book: Book;
  chapter: Block;
  onPickScene: () => void;
  onOpenReader: (chapterId: string) => void;
  onOpenHistory: (ref: EntityRef) => void;
}) => {
  const [expanded, setExpanded] = useState(true);
  const createScene = useAppStore((s) => s.createScene);
  const renameEntity = useAppStore((s) => s.renameEntity);
  const setEntityDeleted = useAppStore((s) => s.setEntityDeleted);
  const childIds = current(chapter.childIds, []);
  const scenes = childIds
    .map((id) => book.entities.scenes[id])
    .filter((s): s is Block => Boolean(s))
    .filter((s) => !current(s.isDeleted, false));

  return (
    <div>
      <div className="tree-row">
        <button className="toggle" onClick={() => setExpanded((v) => !v)}>
          {expanded ? '▾' : '▸'}
        </button>
        <button
          className="label"
          onDoubleClick={() => {
            const name = prompt('Имя главы', current(chapter.name, ''));
            if (name !== null) renameEntity(book.id, { kind: 'chapter', id: chapter.id }, name);
          }}
          onClick={() => setExpanded((v) => !v)}
        >
          📖 {current(chapter.name, '')}
        </button>
        <span className="actions">
          <button
            title="Просмотр главы"
            aria-label="Просмотр главы"
            onClick={() => onOpenReader(chapter.id)}
          >
            👁
          </button>
          <button
            title="История"
            aria-label="История"
            onClick={() => onOpenHistory({ kind: 'chapter', id: chapter.id })}
          >
            ⏱
          </button>
          <button
            title="Сцена"
            aria-label="Создать сцену"
            onClick={() => createScene(book.id, chapter.id, 'Новая сцена')}
          >
            ＋
          </button>
          <button
            title="Удалить"
            aria-label="Удалить главу"
            onClick={() => {
              if (confirm('Удалить главу? Её можно будет восстановить из истории арки.')) {
                setEntityDeleted(book.id, { kind: 'chapter', id: chapter.id }, true);
              }
            }}
          >
            🗑
          </button>
        </span>
      </div>
      {expanded && (
        <div className="tree-children">
          {scenes.map((scene) => (
            <SceneNode
              key={scene.id}
              book={book}
              scene={scene}
              onPickScene={onPickScene}
              onOpenHistory={onOpenHistory}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const SceneNode = ({
  book,
  scene,
  onPickScene,
  onOpenHistory,
}: {
  book: Book;
  scene: Block;
  onPickScene: () => void;
  onOpenHistory: (ref: EntityRef) => void;
}) => {
  const selectScene = useAppStore((s) => s.selectScene);
  const selectedSceneId = useAppStore((s) => s.selectedSceneId);
  const renameEntity = useAppStore((s) => s.renameEntity);
  const setEntityDeleted = useAppStore((s) => s.setEntityDeleted);
  const isSelected = selectedSceneId === scene.id;
  return (
    <div className={`tree-row${isSelected ? ' is-selected' : ''}`}>
      <span className="toggle">·</span>
      <button
        className="label"
        onDoubleClick={() => {
          const name = prompt('Имя сцены', current(scene.name, ''));
          if (name !== null) renameEntity(book.id, { kind: 'scene', id: scene.id }, name);
        }}
        onClick={() => {
          selectScene(scene.id);
          onPickScene();
        }}
      >
        🎬 {current(scene.name, '')}
      </button>
      <span className="actions">
        <button
          title="История"
          aria-label="История"
          onClick={() => onOpenHistory({ kind: 'scene', id: scene.id })}
        >
          ⏱
        </button>
        <button
          title="Удалить"
          aria-label="Удалить сцену"
          onClick={() => {
            if (confirm('Удалить сцену? Её можно будет восстановить из истории главы.')) {
              setEntityDeleted(book.id, { kind: 'scene', id: scene.id }, true);
            }
          }}
        >
          🗑
        </button>
      </span>
    </div>
  );
};
