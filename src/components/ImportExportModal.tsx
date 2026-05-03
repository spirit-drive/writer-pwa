import { useRef, useState } from 'react';
import {
  downloadExport,
  exportToJson,
  importAppData,
  parseAppData,
  type ImportMode,
} from '../services/importExport';

type Props = { onClose: () => void };

export const ImportExportModal = ({ onClose }: Props) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const handleFile = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const data = parseAppData(text);
      await importAppData(data, mode);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Импорт / Экспорт</h2>
        <section>
          <h3>Экспорт</h3>
          <p style={{ color: 'var(--color-text-dim)', margin: 0 }}>
            Сохраняет всё: книги со всей историей, словари, настройки. Файл — обычный JSON.
          </p>
          <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
            <button className="primary" onClick={() => downloadExport()}>
              💾 Скачать JSON
            </button>
            <button onClick={() => setShowRaw((v) => !v)}>
              {showRaw ? 'Скрыть' : 'Показать'} raw
            </button>
          </div>
          {showRaw && (
            <textarea
              readOnly
              rows={8}
              value={exportToJson()}
              style={{ fontFamily: 'monospace', fontSize: 12 }}
            />
          )}
        </section>

        <section>
          <h3>Импорт</h3>
          <label style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>режим:</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as ImportMode)}
              style={{ width: 'auto' }}
            >
              <option value="merge">merge — добавить к существующему</option>
              <option value="replace">replace — полная замена</option>
            </select>
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          {busy && <p>Импортируем…</p>}
          {error && <p style={{ color: 'var(--color-danger)' }}>{error}</p>}
        </section>

        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
};
