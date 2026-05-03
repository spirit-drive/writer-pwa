import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles/index.css';

const updateSW = registerSW({
  onNeedRefresh() {
    console.info('[Writer PWA] доступно обновление, перезагрузите страницу');
  },
  onOfflineReady() {
    console.info('[Writer PWA] готово к офлайн-работе');
  },
});

void updateSW;

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
