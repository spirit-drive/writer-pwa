import type { Block, Book, Paragraph, Shot } from '../types/domain';
import { initVersion } from './dataItem';
import { newId } from './ids';

export const createBlock = (name: string, desc = ''): Block => ({
  id: newId(),
  name: initVersion(name),
  desc: initVersion(desc),
  isDeleted: initVersion(false),
  childIds: initVersion<string[]>([]),
});

export const createParagraph = (content = '', index = 0): Paragraph => ({
  id: newId(),
  content: initVersion(content),
  index,
  isDeleted: initVersion(false),
});

export const createShot = (name = 'Новый кадр', desc = '', targetLength = 1000): Shot => {
  const block = createBlock(name, desc);
  return {
    ...block,
    targetLength,
    paragraphs: [createParagraph('', 0)],
    bodyHtml: initVersion('<p></p>'),
  };
};

export const createBook = (name = 'Новая книга'): Book => ({
  id: newId(),
  name: initVersion(name),
  desc: initVersion(''),
  dictionary: [],
  arcOrder: initVersion<string[]>([]),
  isDeleted: initVersion(false),
  entities: {
    arcs: {},
    chapters: {},
    scenes: {},
    shots: {},
  },
});
