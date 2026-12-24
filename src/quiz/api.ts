import { isOwnImage } from './library';
import { cleanQuiz, type Quiz } from './schema';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface SavedQuiz {
  id: string;
  etag: string;
  quiz: Quiz;
}

async function call<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError(0, 'Нет связи с сервером');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? 'Сервер не ответил, попробуйте ещё раз');
  }
  return data as T;
}

const withKey = (key: string) => ({ 'x-quiz-key': key });

async function load(url: string, options?: RequestInit): Promise<SavedQuiz> {
  const data = await call<{ id: string; etag: string; quiz: unknown }>(url, options);
  const quiz = cleanQuiz(data.quiz, isOwnImage);
  if (!quiz) throw new ApiError(500, 'Квиз повреждён');
  return { id: data.id, etag: data.etag, quiz };
}

export const loadForPlay = (id: string) => load(`/api/quiz?id=${encodeURIComponent(id)}`);
export const loadForEdit = (key: string) => load('/api/quiz', { headers: withKey(key) });

export const saveQuiz = (key: string, quiz: Quiz, etag: string | null) =>
  call<{ id: string; etag: string }>('/api/quiz', {
    method: 'PUT',
    headers: { ...withKey(key), 'content-type': 'application/json' },
    body: JSON.stringify({ quiz, etag }),
  });

export const deleteQuiz = (key: string) => call('/api/quiz', { method: 'DELETE', headers: withKey(key) });

export const uploadImage = (key: string, image: Blob) =>
  call<{ src: string }>('/api/image', { method: 'POST', headers: withKey(key), body: image });
