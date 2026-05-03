import { useMemo } from 'react';
import { useAppStore } from '../store/appStore';
import type { Block, Shot } from '../types/domain';
import { current } from '../utils/dataItem';

type Props = {
  bookId: string;
  chapterId: string;
  onClose: () => void;
};

/**
 * Режим просмотра главы: весь текст всех сцен/кадров главы выводится сплошным
 * текстом (без редактирования) для оценки картины целиком.
 */
export const ChapterReader = ({ bookId, chapterId, onClose }: Props) => {
  const book = useAppStore((s) => s.books[bookId]);
  const chapter: Block | undefined = book?.entities.chapters[chapterId];

  const html = useMemo(() => {
    if (!book || !chapter) return '';
    const sceneIds = current(chapter.childIds, []);
    let out = '';
    for (const sid of sceneIds) {
      const scene = book.entities.scenes[sid];
      if (!scene || current(scene.isDeleted, false)) continue;
      out += `<h2>${escapeHtml(current(scene.name, ''))}</h2>`;
      const shotIds = current(scene.childIds, []);
      for (const shid of shotIds) {
        const sh: Shot | undefined = book.entities.shots[shid];
        if (!sh || current(sh.isDeleted, false)) continue;
        out += current(sh.bodyHtml, '');
      }
    }
    return out;
  }, [book, chapter]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 760 }}>
        <h2>Просмотр главы: {chapter ? current(chapter.name, '') : ''}</h2>
        <div
          // Содержимое — это HTML, который мы сами генерили в TipTap (мы ему доверяем);
          // для пущей безопасности всё-таки экранируем имена сцен через escapeHtml.
          dangerouslySetInnerHTML={{ __html: html }}
          style={{ fontSize: 16, lineHeight: 1.7 }}
        />
        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
};

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
