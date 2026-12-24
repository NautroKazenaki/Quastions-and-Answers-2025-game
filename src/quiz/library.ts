import { cleanQuiz, type Quiz } from './schema';

/** Квизы, собранные в этом браузере. Ключ даёт право на правки. */
export interface OwnQuiz {
  key: string;
  /** Появляется после первого сохранения на сервер. */
  id?: string;
  title: string;
  year: number;
  changedAt: number;
}

export interface Draft {
  quiz: Quiz;
  /** Версия на сервере, с которой начинали правки. */
  etag: string | null;
  /** Есть правки, которых нет на сервере. */
  dirty: boolean;
}

const LIBRARY = 'quiz-library';
const draftKey = (key: string) => `quiz-draft:${key}`;

function read(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
}

export function ownQuizzes(): OwnQuiz[] {
  const list = read(LIBRARY);
  return Array.isArray(list) ? (list as OwnQuiz[]).sort((a, b) => b.changedAt - a.changedAt) : [];
}

export const hasOwnQuizzes = () => ownQuizzes().length > 0;
export const findOwn = (id: string) => ownQuizzes().find(q => q.id === id);

export function remember(entry: OwnQuiz) {
  const before = ownQuizzes().find(q => q.key === entry.key);
  const rest = ownQuizzes().filter(q => q.key !== entry.key);
  localStorage.setItem(LIBRARY, JSON.stringify([{ ...before, ...entry, id: entry.id ?? before?.id }, ...rest]));
}

export function forget(key: string) {
  localStorage.setItem(LIBRARY, JSON.stringify(ownQuizzes().filter(q => q.key !== key)));
  localStorage.removeItem(draftKey(key));
}

export function loadDraft(key: string): Draft | null {
  const raw = read(draftKey(key)) as Partial<Draft> | null;
  const quiz = raw && cleanQuiz(raw.quiz, isOwnImage);
  return quiz ? { quiz, etag: raw?.etag ?? null, dirty: raw?.dirty !== false } : null;
}

export const saveDraft = (key: string, draft: Draft) => localStorage.setItem(draftKey(key), JSON.stringify(draft));

/** Сервер проверяет строже, здесь отсекаем только явно чужое. */
export const isOwnImage = (src: string) =>
  /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/images\//i.test(src) || src.startsWith('/local-blob/images/');

export function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
