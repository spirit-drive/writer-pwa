import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../store/appStore';
import type { Paragraph, Shot } from '../types/domain';
import { current } from '../utils/dataItem';
import { copyAsHtml } from '../services/clipboard';
import { ShotEditor } from './editor/ShotEditor';
import { ShotGutter } from './editor/ShotGutter';
import { SpellCheckPanel } from './SpellCheckPanel';
import { AnalysisPanel } from './AnalysisPanel';

type Props = {
  bookId: string;
  sceneId: string;
  shotId: string;
};

export const ShotCard = ({ bookId, shotId }: Props) => {
  const book = useAppStore((s) => s.books[bookId]);
  const expanded = useAppStore((s) => Boolean(s.expandedShotIds[shotId]));
  const toggleShot = useAppStore((s) => s.toggleShotExpanded);
  const renameEntity = useAppStore((s) => s.renameEntity);
  const setEntityDesc = useAppStore((s) => s.setEntityDesc);
  const setEntityDeleted = useAppStore((s) => s.setEntityDeleted);
  const setShotTargetLength = useAppStore((s) => s.setShotTargetLength);
  const updateShotParagraphs = useAppStore((s) => s.updateShotParagraphs);
  const saveShotCheckpoint = useAppStore((s) => s.saveShotCheckpoint);
  const rollbackParagraph = useAppStore((s) => s.rollbackParagraph);
  const saveHash = useAppStore((s) => s.shotSaveHashes[shotId] ?? 0);
  const resetTick = useAppStore((s) => s.shotResetTicks[shotId] ?? 0);

  const shot: Shot | undefined = book?.entities.shots[shotId];
  const wrapRef = useRef<HTMLDivElement>(null);
  const [showSpellCheck, setShowSpellCheck] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const charCount = useMemo(() => {
    if (!shot) return 0;
    return shot.paragraphs
      .filter((p) => !current(p.isDeleted, false))
      .map((p) => current(p.content, ''))
      .join('\n').length;
  }, [shot]);

  useEffect(() => {
    if (!shot) return;
    if (saveHash === 0) {
      // Если у кадра ещё нет точки сохранения — фиксируем «на старте» (всё считается сохранённым).
      // Это происходит в стор-экшене ниже, но безопаснее проинициализировать на mount.
      void saveShotCheckpoint(shotId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotId]);

  if (!shot) return null;

  const target = shot.targetLength;
  const inRange = Math.abs(charCount - target) <= 10;
  const counterClass = `counter-pill ${inRange ? 'ok' : 'bad'}`;

  const onEditorChange = (paragraphs: Paragraph[], html: string) => {
    updateShotParagraphs(bookId, shotId, paragraphs, html);
  };

  return (
    <article className="shot-card" ref={wrapRef}>
      <div className="shot-header" onClick={() => toggleShot(shotId)}>
        <span className="title">
          {expanded ? '▾' : '▸'} {current(shot.name, '')}
        </span>
        <span className={counterClass}>
          {charCount} / {target}
        </span>
      </div>
      {expanded && (
        <div className="shot-body">
          <div className="shot-meta">
            <input
              type="text"
              value={current(shot.name, '')}
              onChange={(e) =>
                renameEntity(bookId, { kind: 'shot', id: shotId }, e.target.value)
              }
              placeholder="Название кадра"
            />
            <label>
              цель, знаков
              <input
                type="number"
                min={0}
                value={target}
                onChange={(e) =>
                  setShotTargetLength(bookId, shotId, Math.max(0, Number(e.target.value) || 0))
                }
              />
            </label>
          </div>
          <div className="shot-meta">
            <textarea
              className="desc"
              placeholder="Описание / синопсис кадра"
              value={current(shot.desc, '')}
              onChange={(e) => setEntityDesc(bookId, { kind: 'shot', id: shotId }, e.target.value)}
              rows={2}
            />
          </div>
          <ShotEditor
            shot={shot}
            saveHash={saveHash}
            resetTick={resetTick}
            onChange={onEditorChange}
            renderGutter={(state, editor) => (
              <ShotGutter
                state={state}
                editor={editor}
                onRollback={(pid) => rollbackParagraph(bookId, shotId, pid)}
              />
            )}
          />
          {showSpellCheck && (
            <SpellCheckPanel
              bookId={bookId}
              shot={shot}
              onClose={() => setShowSpellCheck(false)}
            />
          )}
          {showAnalysis && (
            <AnalysisPanel shot={shot} onClose={() => setShowAnalysis(false)} />
          )}
          <div className="shot-actions">
            <button
              className="primary"
              onClick={() => {
                void saveShotCheckpoint(shotId);
              }}
              title="Сохранить — фиксирует текущий текст как точку отката"
            >
              💾 Сохранить
            </button>
            <button
              onClick={() => {
                const html = current(shot.bodyHtml, '');
                const plain = shot.paragraphs
                  .filter((p) => !current(p.isDeleted, false))
                  .map((p) => current(p.content, ''))
                  .join('\n\n');
                void copyAsHtml(html, plain);
              }}
              title="Копировать с сохранением форматирования (вставится в Word/Docx)"
            >
              📋 Копировать
            </button>
            <button onClick={() => setShowSpellCheck((v) => !v)}>
              🔤 Орфография
            </button>
            <button onClick={() => setShowAnalysis((v) => !v)}>📊 Анализ</button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Удалить кадр? Можно будет восстановить из истории сцены.')) {
                  setEntityDeleted(bookId, { kind: 'shot', id: shotId }, true);
                }
              }}
            >
              🗑 Удалить
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
