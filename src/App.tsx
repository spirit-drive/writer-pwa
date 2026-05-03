import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { SceneView } from './components/SceneView';
import { ImportExportModal } from './components/ImportExportModal';
import { SettingsModal } from './components/SettingsModal';
import { ChapterReader } from './components/ChapterReader';
import { useAppStore } from './store/appStore';
import './styles/sidebar.css';
import './styles/scene.css';
import './styles/shot.css';

const App = () => {
  const ready = useAppStore((s) => s.ready);
  const init = useAppStore((s) => s.init);
  const settings = useAppStore((s) => s.settings);
  const selectedBookId = useAppStore((s) => s.selectedBookId);
  const selectedSceneId = useAppStore((s) => s.selectedSceneId);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [readerOpen, setReaderOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) void init();
  }, [ready, init]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  // На десктопе сайдбар всегда открыт; на mobile — toggle.
  const isWide = typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches;
  const sidebarOpenEffective = isWide || sidebarOpen;

  if (!ready) {
    return (
      <div className="app">
        <header className="app-header">
          <h1>Writer PWA</h1>
        </header>
        <div className="app-body">
          <main className="app-content">
            <div className="empty-state">
              <h2>Загружаем…</h2>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <button
          className="icon-btn"
          aria-label="Меню"
          onClick={() => setSidebarOpen((v) => !v)}
        >
          ☰
        </button>
        <h1>Writer PWA</h1>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className="icon-btn"
            aria-label="Импорт/экспорт"
            title="Импорт/экспорт"
            onClick={() => setImportOpen(true)}
          >
            ⇅
          </button>
          <button
            className="icon-btn"
            aria-label="Настройки"
            title="Настройки"
            onClick={() => setSettingsOpen(true)}
          >
            ⚙
          </button>
        </div>
      </header>
      <div className="app-body">
        {sidebarOpenEffective && !isWide && (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
        )}
        <Sidebar
          isOpen={sidebarOpenEffective}
          onClose={() => setSidebarOpen(false)}
          onOpenReader={(chapterId) => setReaderOpen(chapterId)}
        />
        <main className="app-content">
          {selectedBookId && selectedSceneId ? (
            <SceneView bookId={selectedBookId} sceneId={selectedSceneId} />
          ) : selectedBookId ? (
            <div className="empty-state">
              <h2>Выберите сцену в боковом меню</h2>
              <p>
                Книга → Арка → Глава → Сцена. Внутри сцены живут «кадры» — атомарные блоки
                текста, на которых построена вся работа с произведением.
              </p>
            </div>
          ) : (
            <div className="empty-state">
              <h2>Создайте первую книгу</h2>
              <p>Откройте меню слева и нажмите «Новая книга».</p>
            </div>
          )}
        </main>
      </div>

      {importOpen && <ImportExportModal onClose={() => setImportOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {readerOpen && (
        <ChapterReader
          bookId={selectedBookId ?? ''}
          chapterId={readerOpen}
          onClose={() => setReaderOpen(null)}
        />
      )}
    </div>
  );
};

export default App;
