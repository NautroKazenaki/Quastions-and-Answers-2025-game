import {
  BlobNotFoundError,
  BlobPreconditionFailedError,
  BlobStoreSuspendedError,
  copy,
  del,
  head,
  list,
  put,
} from '@vercel/blob';

/** Кто-то сохранил квиз раньше нас. */
export class ConflictError extends Error {}
/** Хранилище не подключено или исчерпало лимит. */
export class StorageDownError extends Error {}

export interface Storage {
  read(path: string): Promise<{ text: string; etag: string } | null>;
  /** etag null: файла ещё не должно быть. */
  write(path: string, text: string, etag: string | null): Promise<string>;
  saveImage(path: string, bytes: Uint8Array, type: string): Promise<string>;
  remove(targets: string[]): Promise<void>;
  clear(folder: string): Promise<void>;
  isImage(src: string, folder: string): boolean;
}

const YEAR = 60 * 60 * 24 * 365;

/** Метки версий сравниваем без кавычек и признака сжатия, которые добавляет CDN. */
const plain = (etag: unknown) => String(etag ?? '').replace(/^W\/|"/g, '');
export const sameVersion = (a: unknown, b: unknown) => plain(a) === plain(b);

/** Тексты последних версий: у одной метки текст всегда один и тот же. */
const known = new Map<string, string>();

function remember(path: string, etag: string, text: string) {
  if (known.size >= 50) known.delete(known.keys().next().value!);
  known.set(path + plain(etag), text);
}

async function download(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new StorageDownError(`Хранилище ответило ${response.status}`);
  return { text: await response.text(), etag: response.headers.get('etag') };
}

/** Копия лежит по новому адресу, поэтому CDN не может отдать вместо неё старый файл. */
async function downloadFresh(url: string, path: string) {
  const { url: fresh } = await copy(url, `fresh/${path}`, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
  try {
    return (await download(fresh)).text;
  } finally {
    await del(fresh).catch(console.error);
  }
}

const translate = (error: unknown): never => {
  if (error instanceof BlobPreconditionFailedError) throw new ConflictError();
  if (error instanceof BlobStoreSuspendedError) throw new StorageDownError('Хранилище исчерпало месячный лимит');
  throw error;
};

const blobStorage: Storage = {
  async read(path) {
    try {
      const { url, etag } = await head(path);
      let text = known.get(path + plain(etag));
      if (text === undefined) {
        const saved = await download(url);
        // После правки CDN ещё до минуты отдаёт старый файл. Копия тратит операцию, поэтому только тогда
        text = sameVersion(saved.etag, etag) ? saved.text : await downloadFresh(url, path);
        remember(path, etag, text);
      }
      return { text, etag };
    } catch (error) {
      if (error instanceof BlobNotFoundError) return null;
      return translate(error);
    }
  },

  async write(path, text, etag) {
    const options = { access: 'public', contentType: 'application/json', cacheControlMaxAge: 60 } as const;
    try {
      const saved = etag
        ? await put(path, text, { ...options, allowOverwrite: true, ifMatch: etag })
        : await put(path, text, options);
      remember(path, saved.etag, text);
      return saved.etag;
    } catch (error) {
      if (error instanceof Error && /already exists/i.test(error.message)) throw new ConflictError();
      return translate(error);
    }
  },

  async saveImage(path, bytes, contentType) {
    try {
      // Имя картинки это отпечаток содержимого, поэтому повторная запись ничего не меняет
      const saved = await put(path, Buffer.from(bytes), {
        access: 'public',
        contentType,
        allowOverwrite: true,
        cacheControlMaxAge: YEAR,
      });
      return saved.url;
    } catch (error) {
      return translate(error);
    }
  },

  async remove(targets) {
    if (targets.length > 0) await del(targets);
  },

  async clear(folder) {
    for (let more = true; more; ) {
      const { blobs, hasMore } = await list({ prefix: folder });
      if (blobs.length > 0) await del(blobs.map(blob => blob.url));
      more = hasMore;
    }
  },

  isImage(src, folder) {
    const match = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/(.+)$/i.exec(src);
    return match !== null && match[1].startsWith(folder) && /^[a-f0-9]+\.(webp|jpg|png)$/.test(match[1].slice(folder.length));
  },
};

/** На Vercel работает Blob, на своём компьютере обычная папка .local-blob. */
export async function getStorage(): Promise<Storage> {
  if (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) return blobStorage;
  if (process.env.VERCEL) throw new StorageDownError('Хранилище ещё не подключено');
  return (await import('./localStorage.js')).localStorage;
}
