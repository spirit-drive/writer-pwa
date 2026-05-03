import Paragraph from '@tiptap/extension-paragraph';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { newId } from '../../utils/ids';

/**
 * Расширяем стандартный TipTap-абзац, добавляя ему стабильный id
 * (data-paragraph-id). Это нужно для:
 *   - привязки gutter-индикатора к абзацу;
 *   - корректного diff'а между сохранёнными версиями;
 *   - rollback одного абзаца.
 *
 * Используем ProseMirror-плагин, который автоматически проставляет dataId
 * каждому абзацу без id (при создании новых параграфов через Enter и при
 * парсинге HTML без атрибута). Это даёт стабильный id, переживающий
 * undo/redo и сериализацию.
 */
const pluginKey = new PluginKey('paragraphIdPlugin');

export const ParagraphWithId = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      dataId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-paragraph-id') ?? null,
        renderHTML: (attributes) => {
          const id = attributes.dataId as string | null;
          if (!id) return {};
          return { 'data-paragraph-id': id };
        },
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: pluginKey,
        appendTransaction: (_transactions, _oldState, newState) => {
          const seen = new Set<string>();
          const tr = newState.tr;
          let modified = false;
          newState.doc.descendants((node, pos) => {
            if (node.type.name !== 'paragraph') return;
            const id = node.attrs.dataId as string | null;
            if (!id || seen.has(id)) {
              const fresh = newId();
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, dataId: fresh });
              seen.add(fresh);
              modified = true;
            } else {
              seen.add(id);
            }
          });
          return modified ? tr : null;
        },
      }),
    ];
  },
});
