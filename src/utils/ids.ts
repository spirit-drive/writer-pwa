import { customAlphabet } from 'nanoid';

// Кастомный алфавит без символов, которые могут запутать в URL/файлах
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nano = customAlphabet(alphabet, 16);

export const newId = (): string => nano();

export const newIdWithPrefix = (prefix: string): string => `${prefix}_${nano()}`;
