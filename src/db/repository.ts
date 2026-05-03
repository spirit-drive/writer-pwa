import type { Book } from '../types/domain';
import { db } from './database';

export const listBooks = async (): Promise<Book[]> => {
  return db.books.toArray();
};

export const getBook = async (id: string): Promise<Book | undefined> => {
  return db.books.get(id);
};

export const putBook = async (book: Book): Promise<void> => {
  await db.books.put(book);
};

export const deleteBookHard = async (id: string): Promise<void> => {
  await db.books.delete(id);
};
