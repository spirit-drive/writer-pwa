import { useMemo } from 'react';
import type { DynamicsScore, Shot } from '../types/domain';
import { analyzeShot } from '../services/analysis';

const tenseLabel = (t: DynamicsScore['tense']): string => {
  switch (t) {
    case 'past':
      return 'прошедшее';
    case 'present':
      return 'настоящее';
    case 'mixed':
      return 'смешанное';
    case 'unknown':
    default:
      return 'не определено';
  }
};

type Props = {
  shot: Shot;
  onClose: () => void;
};

export const AnalysisPanel = ({ shot, onClose }: Props) => {
  const analysis = useMemo(() => analyzeShot(shot.paragraphs), [shot.paragraphs]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Лингвистический анализ</h2>
        <section>
          <h3 style={{ margin: '6px 0' }}>Сенсорика</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Зрение: {analysis.sensory.sight}</li>
            <li>Слух: {analysis.sensory.hearing}</li>
            <li>Запах: {analysis.sensory.smell}</li>
            <li>Вкус: {analysis.sensory.taste}</li>
            <li>Осязание: {analysis.sensory.touch}</li>
            <li>
              <strong>Всего сенсорных маркеров: {analysis.sensory.total}</strong>
            </li>
          </ul>
        </section>
        <section>
          <h3 style={{ margin: '6px 0' }}>Аллитерация</h3>
          {analysis.alliteration.length === 0 ? (
            <p style={{ color: 'var(--color-text-dim)' }}>
              Заметной аллитерации не найдено.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {analysis.alliteration.map((h, i) => (
                <li key={i}>
                  <code>{h.consonant}</code> ×{h.count}: «{h.excerpt}…»
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 style={{ margin: '6px 0' }}>Динамика</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Глаголов: {(analysis.dynamics.verbsRatio * 100).toFixed(1)}%</li>
            <li>Прилагательных: {(analysis.dynamics.adjectivesRatio * 100).toFixed(1)}%</li>
            <li>
              Время: <strong>{tenseLabel(analysis.dynamics.tense)}</strong>
            </li>
          </ul>
        </section>
        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
};
