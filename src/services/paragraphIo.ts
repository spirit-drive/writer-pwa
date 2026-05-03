// Конвертация между TipTap-документом и доменной моделью Paragraph[].

import type { JSONContent } from '@tiptap/react';
import type { Paragraph } from '../types/domain';
import { current } from '../utils/dataItem';
import { newId } from '../utils/ids';

/** Извлечь plain text из узла абзаца (с inline-структурой). */
const nodeToPlainText = (node: JSONContent): string => {
  if (typeof node.text === 'string') return node.text;
  const children = node.content ?? [];
  let s = '';
  for (const c of children) {
    if (c.type === 'hardBreak') s += '\n';
    else s += nodeToPlainText(c);
  }
  return s;
};

/** Превратить TipTap JSON в массив доменных Paragraph (с id). */
export const docToParagraphs = (doc: JSONContent): Paragraph[] => {
  const top = doc.content ?? [];
  const result: Paragraph[] = [];
  let idx = 0;
  for (const block of top) {
    if (block.type !== 'paragraph' && block.type !== 'heading') continue;
    const id =
      (block.attrs && typeof block.attrs.dataId === 'string' && block.attrs.dataId) || newId();
    result.push({
      id,
      index: idx++,
      content: [{ value: nodeToPlainText(block), timestamp: Date.now() }],
      isDeleted: [{ value: false, timestamp: Date.now() }],
    });
  }
  return result;
};

/** Из доменной модели — назад в TipTap JSON (используется при rollback). */
export const paragraphsToDoc = (paragraphs: Paragraph[]): JSONContent => ({
  type: 'doc',
  content: paragraphs
    .filter((p) => !current(p.isDeleted, false))
    .map<JSONContent>((p) => ({
      type: 'paragraph',
      attrs: { dataId: p.id },
      content: current(p.content, '')
        ? [{ type: 'text', text: current(p.content, '') }]
        : [],
    })),
});
