import { createHash } from 'node:crypto';
import { ConflictError, StorageDownError } from './storage.js';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

/** Превращает любую ошибку в понятный ответ. */
export const handle = (run: (request: Request) => Promise<Response>) => async (request: Request) => {
  try {
    return await run(request);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    if (error instanceof ConflictError) return json({ error: 'На сервере уже есть версия новее' }, 409);
    if (error instanceof StorageDownError) return json({ error: error.message }, 503);
    console.error(error);
    return json({ error: 'Сервер не справился, попробуйте ещё раз' }, 500);
  }
};

/**
 * Адрес квиза получается из секретного ключа, и только в эту сторону.
 * Поэтому права на правку проверяются без базы и паролей.
 */
export function idFromKey(request: Request): string {
  const key = request.headers.get('x-quiz-key') ?? '';
  if (!/^[\w-]{22}$/.test(key)) throw new HttpError(403, 'Нет ключа для правок');
  return createHash('sha256').update(key).digest('base64url').slice(0, 12);
}

const hits = new Map<string, number[]>();

/** Грубая защита от скриптов: считает запросы в памяти одного сервера. */
export function limitRate(request: Request, action: string, max: number) {
  const now = Date.now();
  const window = 10 * 60 * 1000;
  const address = request.headers.get('x-real-ip') ?? 'local';
  const id = `${action}:${address}`;
  const recent = (hits.get(id) ?? []).filter(time => now - time < window);
  if (recent.length >= max) throw new HttpError(429, 'Слишком много запросов, подождите несколько минут');
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(id, recent);
}

export async function readBody(request: Request, maxBytes: number): Promise<Uint8Array> {
  const tooBig = () => new HttpError(413, 'Слишком большой файл');
  if (Number(request.headers.get('content-length')) > maxBytes) throw tooBig();
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > maxBytes) throw tooBig();
  return bytes;
}
