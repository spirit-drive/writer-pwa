import DiffMatchPatch from 'diff-match-patch';
import type { Paragraph } from '../types/domain';
import { current } from './dataItem';

const dmp = new DiffMatchPatch();

export type DiffSegment = {
  type: 'equal' | 'insert' | 'delete';
  text: string;
};

/** WebStorm-style word/char diff между двумя строками. */
export const diffStrings = (oldText: string, newText: string): DiffSegment[] => {
  const raw = dmp.diff_main(oldText, newText);
  dmp.diff_cleanupSemantic(raw);
  return raw.map(([op, text]) => ({
    type: op === 0 ? 'equal' : op === 1 ? 'insert' : 'delete',
    text,
  }));
};

export type ParagraphDiffStatus = 'added' | 'modified' | 'deleted' | 'unchanged';

/**
 * Сравнивает текущее состояние абзаца с его «сохранённой» (предыдущей по истории)
 * версией и возвращает статус для gutter-индикатора.
 *
 * - 'added': появился после последнего сохранения (история состоит только из текущего значения)
 * - 'modified': значение менялось после сохранения
 * - 'deleted': помечен isDeleted=true
 * - 'unchanged': без изменений
 *
 * @param savedHash «опорная точка» — timestamp, до которого считаем версию «сохранённой».
 *                  Изменения с timestamp > savedHash трактуем как несохранённые.
 */
export const paragraphStatus = (
  paragraph: Paragraph,
  savedHash: number,
): ParagraphDiffStatus => {
  const isDeleted = current(paragraph.isDeleted, false);
  if (isDeleted) {
    const lastDel = paragraph.isDeleted[paragraph.isDeleted.length - 1];
    if (lastDel && lastDel.timestamp > savedHash) return 'deleted';
    return 'unchanged';
  }
  const items = paragraph.content;
  if (items.length === 0) return 'unchanged';

  // Все timestamp'ы итемов
  const before = items.filter((it) => it.timestamp <= savedHash);
  const after = items.filter((it) => it.timestamp > savedHash);

  if (after.length === 0) return 'unchanged';
  if (before.length === 0) {
    // Был добавлен после сохранения. Но если текущее значение пустое и абзац
    // был фактически создан и тут же стёрт, считаем неизменным.
    const last = items[items.length - 1].value;
    return last === '' ? 'unchanged' : 'added';
  }
  // Если текущее значение совпадает со снапшотом на момент сохранения — это
  // могла быть отмена или повторный ввод того же текста, считаем «без изменений».
  const lastValue = items[items.length - 1].value;
  const savedValue = before[before.length - 1].value;
  if (lastValue === savedValue) return 'unchanged';
  return 'modified';
};

/** Вернуть «сохранённое» значение абзаца на момент savedHash. */
export const paragraphValueAt = (paragraph: Paragraph, savedHash: number): string => {
  const before = paragraph.content.filter((it) => it.timestamp <= savedHash);
  if (before.length === 0) return '';
  return before[before.length - 1].value;
};
