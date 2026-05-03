import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { GutterState } from './ShotEditor';
import { diffStrings, paragraphValueAt } from '../../utils/diff';
import { current } from '../../utils/dataItem';

type Props = {
  state: GutterState;
  editor: Editor;
  onRollback: (paragraphId: string) => void;
};

export const ShotGutter = ({ state, onRollback }: Props) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <>
      {Object.entries(state.positions).map(([pid, pos]) => {
        if (pos.status === 'unchanged') return null;
        return (
          <button
            key={pid}
            type="button"
            className={`marker ${pos.status}`}
            style={{ top: pos.top, height: Math.max(pos.height, 24) }}
            title={
              pos.status === 'added'
                ? 'Добавленный абзац — клик: подробности и откат'
                : pos.status === 'modified'
                  ? 'Изменённый абзац'
                  : 'Удалённый абзац'
            }
            onClick={() => setActiveId(pid)}
          >
            <span className="index">{pos.index + 1}</span>
          </button>
        );
      })}
      {activeId && (
        <DiffPopupContainer
          state={state}
          paragraphId={activeId}
          onClose={() => setActiveId(null)}
          onRollback={() => {
            onRollback(activeId);
            setActiveId(null);
          }}
        />
      )}
    </>
  );
};

const DiffPopupContainer = ({
  state,
  paragraphId,
  onClose,
  onRollback,
}: {
  state: GutterState;
  paragraphId: string;
  onClose: () => void;
  onRollback: () => void;
}) => {
  const para = state.paragraphs.find((p) => p.id === paragraphId);
  if (!para) return null;
  const before = paragraphValueAt(para, state.saveHash);
  const after = current(para.content, '');
  const segs = diffStrings(before, after);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Изменения абзаца</h2>
        <div className="diff-popup">
          <div className="segments">
            {segs.map((s, i) => (
              <span key={i} className={`seg-${s.type}`}>
                {s.text}
              </span>
            ))}
          </div>
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
          <button className="primary" onClick={onRollback}>
            Откатить к сохранённому
          </button>
        </div>
      </div>
    </div>
  );
};
