import { useEditor, EditorContent } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Paragraph, Shot } from '../../types/domain';
import { current } from '../../utils/dataItem';
import { docToParagraphs, paragraphsToDoc } from '../../services/paragraphIo';
import { paragraphStatus, type ParagraphDiffStatus } from '../../utils/diff';
import { ParagraphWithId } from './ParagraphWithId';

export type GutterState = {
  paragraphs: Paragraph[];
  saveHash: number;
  /** Координаты абзацев в редакторе для рендера индикаторов. */
  positions: Record<string, { top: number; height: number; index: number; status: ParagraphDiffStatus }>;
};

type Props = {
  shot: Shot;
  saveHash: number;
  /** Инкрементируется в сторе при программных изменениях абзацев (rollback и т.п.) */
  resetTick: number;
  onChange: (paragraphs: Paragraph[], html: string) => void;
  renderGutter: (state: GutterState, editor: Editor) => ReactNode;
};

export const ShotEditor = ({
  shot,
  saveHash,
  resetTick,
  onChange,
  renderGutter,
}: Props) => {
  const [wrapEl, setWrapEl] = useState<HTMLDivElement | null>(null);
  const [positions, setPositions] = useState<GutterState['positions']>({});

  const initialContent = useMemo(() => {
    const html = current(shot.bodyHtml, '');
    if (html) return html;
    return paragraphsToDoc(shot.paragraphs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot.id]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // выключаем дефолтный paragraph-узел — у нас свой с ID
        paragraph: false,
      }),
      ParagraphWithId,
      Underline,
      TextAlign.configure({ types: ['paragraph', 'heading'] }),
      CharacterCount,
      Placeholder.configure({
        placeholder:
          'Текст кадра. Каждый Enter — новый абзац. Цветные плашки слева — изменения с момента «Сохранить».',
      }),
    ],
    content: initialContent,
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      const paragraphs = docToParagraphs(json);
      const html = ed.getHTML();
      onChange(paragraphs, html);
    },
    editorProps: {
      attributes: {
        class: 'shot-editor-content',
        spellcheck: 'false',
      },
    },
  });

  // При смене shot.id или после программного отката (resetTick) — синхронизируем
  // редактор с актуальными абзацами из стора.
  useEffect(() => {
    if (!editor) return;
    const desired = paragraphsToDoc(shot.paragraphs);
    editor.commands.setContent(desired, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot.id, resetTick]);

  // Подписываемся на DOM/редактор и пересчитываем координаты gutter-индикаторов.
  // По правилам react-hooks/refs мы не лезем в DOM в рендере — только через эффекты.
  useEffect(() => {
    if (!wrapEl || !editor) return;
    const recompute = () => {
      const editorEl = wrapEl.querySelector<HTMLElement>('.ProseMirror');
      if (!editorEl) return;
      const wrapRect = wrapEl.getBoundingClientRect();
      const ps = editorEl.querySelectorAll<HTMLElement>('p[data-paragraph-id]');
      const next: GutterState['positions'] = {};
      ps.forEach((el, idx) => {
        const id = el.dataset.paragraphId;
        if (!id) return;
        const r = el.getBoundingClientRect();
        const para = shot.paragraphs.find((p) => p.id === id);
        const status: ParagraphDiffStatus = para ? paragraphStatus(para, saveHash) : 'added';
        next[id] = {
          top: r.top - wrapRect.top,
          height: r.height,
          index: idx,
          status,
        };
      });
      setPositions(next);
    };
    recompute();

    const ro = new ResizeObserver(recompute);
    ro.observe(wrapEl);
    const mo = new MutationObserver(recompute);
    mo.observe(wrapEl, { childList: true, subtree: true, characterData: true });
    const onUpdate = () => recompute();
    editor.on('update', onUpdate);
    editor.on('selectionUpdate', onUpdate);
    return () => {
      ro.disconnect();
      mo.disconnect();
      editor.off('update', onUpdate);
      editor.off('selectionUpdate', onUpdate);
    };
  }, [wrapEl, editor, shot.paragraphs, saveHash]);

  const gutterState: GutterState = { paragraphs: shot.paragraphs, saveHash, positions };

  return (
    <div className="shot-editor-wrap" ref={setWrapEl}>
      <div className="shot-gutter">
        {editor && renderGutter(gutterState, editor)}
      </div>
      <div className="shot-editor">
        <EditorContent editor={editor} />
        <Toolbar editor={editor} />
      </div>
    </div>
  );
};

const Toolbar = ({ editor }: { editor: Editor | null }) => {
  if (!editor) return null;
  const cmd = (run: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    run();
  };
  return (
    <div className="shot-toolbar">
      <div className="group">
        <button
          type="button"
          className={editor.isActive('bold') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleBold().run())}
          title="Жирный (Ctrl+B)"
        >
          <strong>Ж</strong>
        </button>
        <button
          type="button"
          className={editor.isActive('italic') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleItalic().run())}
          title="Курсив (Ctrl+I)"
        >
          <em>К</em>
        </button>
        <button
          type="button"
          className={editor.isActive('underline') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleUnderline().run())}
          title="Подчёркнутый (Ctrl+U)"
        >
          <u>П</u>
        </button>
        <button
          type="button"
          className={editor.isActive('strike') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleStrike().run())}
          title="Зачёркнутый"
        >
          <s>З</s>
        </button>
      </div>
      <div className="group">
        <button
          type="button"
          className={editor.isActive('bulletList') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleBulletList().run())}
          title="Маркированный список"
        >
          •
        </button>
        <button
          type="button"
          className={editor.isActive('orderedList') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleOrderedList().run())}
          title="Нумерованный список"
        >
          1.
        </button>
        <button
          type="button"
          className={editor.isActive('blockquote') ? 'active' : ''}
          onMouseDown={cmd(() => editor.chain().focus().toggleBlockquote().run())}
          title="Цитата"
        >
          ❝
        </button>
      </div>
      <div className="group">
        <button
          type="button"
          onMouseDown={cmd(() => editor.chain().focus().undo().run())}
          title="Отменить (Ctrl+Z)"
        >
          ↶
        </button>
        <button
          type="button"
          onMouseDown={cmd(() => editor.chain().focus().redo().run())}
          title="Повторить (Ctrl+Shift+Z)"
        >
          ↷
        </button>
      </div>
    </div>
  );
};
