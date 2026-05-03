import { useState } from 'react';
import { useAppStore } from '../store/appStore';

type Props = { onClose: () => void };

export const SettingsModal = ({ onClose }: Props) => {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const globalDictionary = useAppStore((s) => s.globalDictionary);

  const [ltUrl, setLtUrl] = useState(settings.languageToolUrl);
  const [ltLang, setLtLang] = useState(settings.languageToolLanguage);

  const save = () => {
    void updateSettings({ languageToolUrl: ltUrl, languageToolLanguage: ltLang });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Настройки</h2>

        <section>
          <h3>Тема</h3>
          <select
            value={settings.theme}
            onChange={(e) =>
              void updateSettings({ theme: e.target.value as 'light' | 'dark' })
            }
          >
            <option value="dark">Тёмная</option>
            <option value="light">Светлая</option>
          </select>
        </section>

        <section>
          <h3>LanguageTool</h3>
          <label>
            URL (оставьте пустым для api.languagetool.org)
            <input
              type="text"
              placeholder="https://my-languagetool.example/v2/check"
              value={ltUrl}
              onChange={(e) => setLtUrl(e.target.value)}
            />
          </label>
          <label>
            Язык
            <input
              type="text"
              placeholder="ru-RU"
              value={ltLang}
              onChange={(e) => setLtLang(e.target.value)}
            />
          </label>
        </section>

        <section>
          <h3>Глобальный словарь ({globalDictionary.length})</h3>
          {globalDictionary.length === 0 ? (
            <p style={{ color: 'var(--color-text-dim)' }}>
              Слов пока нет. Добавляются из панели проверки орфографии.
            </p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {globalDictionary.map((w) => (
                <span key={w} className="pill">
                  {w}
                </span>
              ))}
            </div>
          )}
        </section>

        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
          <button className="primary" onClick={save}>
            Сохранить
          </button>
        </div>
      </div>
    </div>
  );
};
