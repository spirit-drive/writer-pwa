import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../store/appStore';
import { checkSpelling, type LanguageToolMatch } from '../services/languageTool';
import type { Shot } from '../types/domain';
import { current } from '../utils/dataItem';

type Props = {
  bookId: string;
  shot: Shot;
  onClose: () => void;
};

type FetchState =
  | { status: 'loading' }
  | { status: 'ok'; matches: LanguageToolMatch[] }
  | { status: 'error'; message: string };

export const SpellCheckPanel = ({ bookId, shot, onClose }: Props) => {
  const settings = useAppStore((s) => s.settings);
  const globalDict = useAppStore((s) => s.globalDictionary);
  const bookDict = useAppStore((s) => s.books[bookId]?.dictionary ?? []);
  const addToGlobal = useAppStore((s) => s.addToGlobalDictionary);
  const addToBook = useAppStore((s) => s.addToBookDictionary);

  const text = useMemo(
    () =>
      shot.paragraphs
        .filter((p) => !current(p.isDeleted, false))
        .map((p) => current(p.content, ''))
        .join('\n\n'),
    [shot.paragraphs],
  );

  const [state, setState] = useState<FetchState>({ status: 'loading' });
  const reqRef = useRef(0);

  useEffect(() => {
    const reqId = ++reqRef.current;
    checkSpelling(text, settings.languageToolLanguage, settings.languageToolUrl)
      .then((res) => {
        if (reqRef.current !== reqId) return;
        setState({ status: 'ok', matches: res });
      })
      .catch((e: unknown) => {
        if (reqRef.current !== reqId) return;
        setState({
          status: 'error',
          message: e instanceof Error ? e.message : String(e),
        });
      });
    return () => {
      // помечаем запрос устаревшим
      reqRef.current = reqId + 1;
    };
  }, [text, settings.languageToolLanguage, settings.languageToolUrl]);

  const ignoredWords = useMemo(() => {
    const set = new Set<string>();
    for (const w of globalDict) set.add(w.toLowerCase());
    for (const w of bookDict) set.add(w.toLowerCase());
    return set;
  }, [globalDict, bookDict]);

  const filteredMatches = useMemo(() => {
    if (state.status !== 'ok') return null;
    return state.matches.filter((m) => {
      const word = text.slice(m.offset, m.offset + m.length).toLowerCase();
      return !ignoredWords.has(word);
    });
  }, [state, text, ignoredWords]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Проверка орфографии</h2>
        {state.status === 'loading' && <p>Проверяем через LanguageTool…</p>}
        {state.status === 'error' && (
          <p style={{ color: 'var(--color-danger)' }}>
            Не удалось получить ответ от LanguageTool: {state.message}
          </p>
        )}
        {filteredMatches && filteredMatches.length === 0 && (
          <p>Ошибок не найдено. 👌</p>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filteredMatches?.map((m, i) => {
            const word = text.slice(m.offset, m.offset + m.length);
            return (
              <div className="spell-issue" key={`${m.rule.id}-${i}`}>
                <div>
                  <span className="word">{word}</span>{' '}
                  <span style={{ color: 'var(--color-text-dim)' }}>{m.message}</span>
                </div>
                {m.replacements.length > 0 && (
                  <div className="suggestions">
                    {m.replacements.slice(0, 6).map((r) => (
                      <span key={r.value} className="pill">
                        {r.value}
                      </span>
                    ))}
                  </div>
                )}
                <div className="modal-actions">
                  <button onClick={() => addToGlobal(word)}>+ В глобальный словарь</button>
                  <button onClick={() => addToBook(bookId, word)}>+ В словарь книги</button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  );
};
