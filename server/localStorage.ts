import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ConflictError, type Storage } from './storage.js';

/** Замена Vercel Blob для разработки. Файлы раздаёт сервер Vite, см. vite.config.ts. */
export const LOCAL_FOLDER = path.resolve('.local-blob');
export const LOCAL_URL = '/local-blob/';

const etagOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

async function readText(file: string) {
  try {
    return await readFile(path.join(LOCAL_FOLDER, file), 'utf8');
  } catch {
    return null;
  }
}

async function save(file: string, data: string | Uint8Array) {
  const target = path.join(LOCAL_FOLDER, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
}

export const localStorage: Storage = {
  async read(file) {
    const text = await readText(file);
    return text === null ? null : { text, etag: etagOf(text) };
  },
  async write(file, text, etag) {
    const current = await readText(file);
    if ((current === null ? null : etagOf(current)) !== etag) throw new ConflictError();
    await save(file, text);
    return etagOf(text);
  },
  async saveImage(file, bytes) {
    await save(file, bytes);
    return LOCAL_URL + file;
  },
  async remove(targets) {
    for (const target of targets) {
      await rm(path.join(LOCAL_FOLDER, target.replace(LOCAL_URL, '')), { force: true });
    }
  },
  async clear(folder) {
    await rm(path.join(LOCAL_FOLDER, folder), { recursive: true, force: true });
  },
  isImage(src, folder) {
    return src.startsWith(LOCAL_URL + folder) && /^[a-f0-9]+\.(webp|jpg|png)$/.test(src.slice((LOCAL_URL + folder).length));
  },
};
