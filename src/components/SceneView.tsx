import { useMemo } from 'react';
import { useAppStore } from '../store/appStore';
import type { Block, Shot } from '../types/domain';
import { current } from '../utils/dataItem';
import { ShotCard } from './ShotCard';

type Props = {
  bookId: string;
  sceneId: string;
};

export const SceneView = ({ bookId, sceneId }: Props) => {
  const book = useAppStore((s) => s.books[bookId]);
  const createShot = useAppStore((s) => s.createShot);
  const setEntityDesc = useAppStore((s) => s.setEntityDesc);
  const renameEntity = useAppStore((s) => s.renameEntity);

  const scene: Block | undefined = book?.entities.scenes[sceneId];
  const shots = useMemo<Shot[]>(() => {
    if (!book || !scene) return [];
    const ids = current(scene.childIds, []);
    return ids
      .map((id) => book.entities.shots[id])
      .filter((sh): sh is Shot => Boolean(sh))
      .filter((sh) => !current(sh.isDeleted, false));
  }, [book, scene]);

  if (!book || !scene) {
    return (
      <div className="empty-state">
        <h2>Сцена не найдена</h2>
      </div>
    );
  }

  const totalChars = shots.reduce((acc, sh) => {
    return (
      acc +
      sh.paragraphs
        .filter((p) => !current(p.isDeleted, false))
        .map((p) => current(p.content, ''))
        .join('').length
    );
  }, 0);

  return (
    <section className="scene-view">
      <div className="scene-header">
        <h2>
          🎬{' '}
          <input
            type="text"
            value={current(scene.name, '')}
            onChange={(e) =>
              renameEntity(bookId, { kind: 'scene', id: sceneId }, e.target.value)
            }
          />
        </h2>
        <div className="scene-meta">
          <span className="pill">кадров: {shots.length}</span>
          <span className="pill">символов: {totalChars}</span>
        </div>
        <textarea
          placeholder="Описание сцены / заметка"
          value={current(scene.desc, '')}
          onChange={(e) => setEntityDesc(bookId, { kind: 'scene', id: sceneId }, e.target.value)}
        />
      </div>

      <div className="scene-toolbar">
        <button
          className="primary"
          onClick={() => createShot(bookId, sceneId, 'Новый кадр')}
        >
          ＋ Новый кадр
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shots.map((shot) => (
          <ShotCard key={shot.id} bookId={bookId} sceneId={sceneId} shotId={shot.id} />
        ))}
        {shots.length === 0 && (
          <div className="empty-state">
            <p>В сцене пока нет кадров. Создайте первый — это будет атомарный блок текста.</p>
          </div>
        )}
      </div>
    </section>
  );
};
