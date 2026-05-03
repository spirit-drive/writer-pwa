# Writer PWA

Mobile-first Progressive Web App для писателей: книги → арки → главы → сцены → кадры.
Работает офлайн, хранит всё локально (IndexedDB), есть полная история изменений
с WebStorm-style diff и быстрым откатом.

## Стек

- **React 19** + **TypeScript** + **Vite 7**
- **TipTap** (ProseMirror) — редактор с пер-абзацными ID для построчной истории
- **Dexie.js** — обёртка над IndexedDB
- **diff-match-patch** — diff/merge движок Google
- **Zustand** — стейт-менеджмент
- **vite-plugin-pwa** — service worker, манифест, офлайн-кеш
- **LanguageTool API** — проверка орфографии (публичный или self-hosted endpoint)

## Возможности

- Иерархия Книга → Арка → Глава → Сцена → Кадр с переименованием/удалением.
- Полная история всех метаданных через `DataItem<T>` — удалённые элементы остаются
  в «истории» родителя и могут быть восстановлены.
- Кадр (Shot) — атомарный текстовый блок с инструментарием форматирования
  (жирный/курсив/подчёркнутый/цитаты/списки), копированием в виде HTML
  (можно вставлять в Word/Docx без потери форматирования).
- Каждый абзац имеет уникальный ID и собственную историю изменений.
- Gutter-индикаторы изменений слева от текста: добавлен (зелёный),
  изменён (синий), удалён (красный). Тап по плашке открывает diff
  и кнопку «Откатить к сохранённому».
- Кнопка **Сохранить** фиксирует текущее состояние всех абзацев как точку отката
  (visual reset gutter-индикаторов).
- Undo/Redo через Ctrl+Z / Ctrl+Shift+Z (TipTap History).
- Счётчик символов с цветовой индикацией: цель ±10 — зелёный, иначе красный.
- Сворачивание/разворачивание кадров для экономии памяти.
- Проверка орфографии (LanguageTool) с возможностью указать свой URL и язык,
  + добавление слов в глобальный и/или книжный словари.
- Лингвистический анализ кадра: сенсорные маркеры, аллитерация, время глагола,
  соотношение глаголов/прилагательных.
- Режим просмотра главы — весь текст глав непрерывно, в одном окне.
- Импорт/экспорт всего приложения как JSON (со всей историей и словарями),
  режимы `merge` и `replace`.
- Mobile-first вёрстка, drawer-сайдбар, тач-таргеты ≥ 36 px,
  широкая (32 px) gutter-полоса для удобного нажатия с телефона.
- PWA: `manifest.json`, service worker, кеширование, оффлайн-режим
  (NetworkFirst для LanguageTool, CacheFirst для статики).

## Локальная разработка

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # сборка production + PWA service worker
npm run preview  # локальный preview production-сборки
npm run lint     # ESLint
```

## Архитектура

```
src/
  types/domain.ts        — модель данных: DataItem<T>, Block, Paragraph, Shot, Book
  db/database.ts         — Dexie + key-value стор
  db/repository.ts       — CRUD по книгам
  utils/                 — ids, dataItem версионирование, diff, фабрики
  store/appStore.ts      — Zustand с CRUD/историей/откатами
  services/
    languageTool.ts      — LanguageTool API клиент
    analysis.ts          — сенсорика/аллитерация/динамика
    importExport.ts      — JSON snapshot/restore
    clipboard.ts         — text/html копирование
    paragraphIo.ts       — TipTap doc ↔ Paragraph[]
  components/
    Sidebar.tsx          — дерево навигации
    SceneView.tsx        — список кадров в сцене
    ShotCard.tsx         — карточка кадра
    ChapterReader.tsx    — режим просмотра главы
    HistoryModal.tsx     — корзина / история
    SettingsModal.tsx, ImportExportModal.tsx, SpellCheckPanel.tsx, AnalysisPanel.tsx
    editor/ShotEditor.tsx, editor/ShotGutter.tsx, editor/ParagraphWithId.ts
  styles/index.css       — design tokens + базовая раскладка
  styles/sidebar.css, scene.css, shot.css
```

## Хранение данных

Всё локально в IndexedDB (`writer-pwa` database):
- `books` — таблица книг (id → Book c полной историей всех вложенных сущностей)
- `kv` — настройки, save-hashes, глобальный словарь

Никакие данные не отправляются на сервер, кроме запросов LanguageTool
(только если пользователь нажал «Орфография»).
