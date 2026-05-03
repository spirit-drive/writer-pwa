import { useMemo } from 'react';
import { useAppStore, type EntityRef } from '../store/appStore';
import type { Block, Book, Shot } from '../types/domain';
import { current } from '../utils/dataItem';

type Props = {
  bookId: string;
  ref_: EntityRef;
  onClose: () => void;
};

/**
 * Универсальная панель истории для Block-сущности (book/arc/chapter/scene/shot).
 *  - Показывает текущие/удалённые дочерние элементы;
 *  - Удалённого ребёнка можно восстановить.
 *  - Для shot — показывает историю абзацев.
 */
export const HistoryModal = ({ bookId, ref_, onClose }: Props) => {
  const book = useAppStore((s) => s.books[bookId]);
  const setEntityDeleted = useAppStore((s) => s.setEntityDeleted);

  const target = useMemo<Block | Shot | Book | null>(() => {
    if (!book) return null;
    if (ref_.kind === 'book') return book;
    if (ref_.kind === 'arc') return book.entities.arcs[ref_.id] ?? null;
    if (ref_.kind === 'chapter') return book.entities.chapters[ref_.id] ?? null;
    if (ref_.kind === 'scene') return book.entities.scenes[ref_.id] ?? null;
    return book.entities.shots[ref_.id] ?? null;
  }, [book, ref_]);

  if (!book || !target) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h2>История</h2>
          <p>Сущность не найдена.</p>
          <div className="modal-actions">
            <button onClick={onClose}>Закрыть</button>
          </div>
        </div>
      </div>
    );
  }

  const childIds: string[] =
    ref_.kind === 'book'
      ? current(book.arcOrder, [])
      : ref_.kind === 'shot'
        ? []
        : current((target as Block).childIds, []);

  const renderChildList = () => {
    if (ref_.kind === 'shot') {
      const shot = target as Shot;
      return (
        <>
          <h3>Абзацы</h3>
          <ul style={{ paddingLeft: 18 }}>
            {shot.paragraphs.map((p) => {
              const deleted = current(p.isDeleted, false);
              return (
                <li key={p.id} style={{ marginBottom: 8 }}>
                  <div style={{ color: deleted ? 'var(--color-text-dim)' : undefined }}>
                    {deleted ? '🗑 ' : ''}#{p.index + 1}: {current(p.content, '')}
                  </div>
                  <details>
                    <summary style={{ color: 'var(--color-text-dim)', fontSize: 13 }}>
                      история ({p.content.length} версий)
                    </summary>
                    <ol>
                      {p.content.map((c, i) => (
                        <li key={i}>
                          <span style={{ color: 'var(--color-text-dim)' }}>
                            {new Date(c.timestamp).toLocaleString()}:
                          </span>{' '}
                          {c.value}
                        </li>
                      ))}
                    </ol>
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      );
    }

    const collectionKey =
      ref_.kind === 'book'
        ? 'arcs'
        : ref_.kind === 'arc'
          ? 'chapters'
          : ref_.kind === 'chapter'
            ? 'scenes'
            : 'shots';
    const collection = book.entities[collectionKey];
    const childKind: 'arc' | 'chapter' | 'scene' | 'shot' =
      collectionKey === 'arcs'
        ? 'arc'
        : collectionKey === 'chapters'
          ? 'chapter'
          : collectionKey === 'scenes'
            ? 'scene'
            : 'shot';
    const items = childIds
      .map((id) => collection[id])
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    return (
      <>
        <h3>Дочерние элементы (включая удалённые)</h3>
        <ul style={{ paddingLeft: 18 }}>
          {items.map((c) => {
            const deleted = current(c.isDeleted, false);
            return (
              <li key={c.id} style={{ marginBottom: 6 }}>
                <span style={{ color: deleted ? 'var(--color-text-dim)' : undefined }}>
                  {deleted ? '🗑 ' : ''}
                  {current(c.name, '(без названия)')}
                </span>
                {deleted && (
                  <button
                    style={{ marginLeft: 8 }}
                    onClick={() =>
                      setEntityDeleted(bookId, { kind: childKind, id: c.id }, false)
                    }
                  >
                    Восстановить
                  </button>
                )}
              </li>
            );
          })}
          {items.length === 0 && (
            <li style={{ color: 'var(--color-text-dim)' }}>пока нет</li>
          )}
        </ul>
      </>
    );
  };

  const nameHistory = (target as Block).name ?? [];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>История: {current((target as Block).name, '')}</h2>
        <section>
          <h3>Изменения названия</h3>
          <ul style={{ paddingLeft: 18, margin: 0 }}>
            {nameHistory.map((it, i) => (
              <li key={i}>
                <span style={{ color: 'var(--color-text-dim)' }}>
                  {new Date(it.timestamp).toLocaleString()}:
                </span>{' '}
                {it.value}
              </li>
            ))}
          </ul>
        </section>
        {renderChildList()}
        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
};
