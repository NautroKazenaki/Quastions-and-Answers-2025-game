import { HttpError, handle, idFromKey, json, limitRate, readBody } from '../server/http.js';
import { ConflictError, getStorage } from '../server/storage.js';
import { cleanQuiz, quizImages } from '../src/quiz/schema.js';

const fileOf = (id: string) => `quizzes/${id}.json`;
const folderOf = (id: string) => `images/${id}/`;
const plain = (etag: unknown) => String(etag ?? '').replace(/^W\/|"/g, '');

function parse(bytes: Uint8Array) {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'Не похоже на квиз');
  }
}

/** По id квиз открывают игроки, по ключу его автор. */
export const GET = handle(async request => {
  const asked = new URL(request.url, 'http://localhost').searchParams.get('id');
  const id = asked ?? idFromKey(request);
  if (!/^[\w-]{12}$/.test(id)) throw new HttpError(404, 'Такого квиза нет');
  const storage = await getStorage();
  const saved = await storage.read(fileOf(id));
  if (!saved) throw new HttpError(404, 'Такого квиза нет');
  return json({ id, etag: saved.etag, quiz: JSON.parse(saved.text) });
});

export const PUT = handle(async request => {
  limitRate(request, 'save', 40);
  const id = idFromKey(request);
  const body = parse(await readBody(request, 300_000));
  const storage = await getStorage();
  const quiz = cleanQuiz(body?.quiz, src => storage.isImage(src, folderOf(id)));
  if (!quiz) throw new HttpError(400, 'Не похоже на квиз');

  const before = await storage.read(fileOf(id));
  if (before && plain(before.etag) !== plain(body.etag)) throw new ConflictError();
  const etag = await storage.write(fileOf(id), JSON.stringify(quiz), before?.etag ?? null);

  // Картинки, которые автор убрал, больше не занимают место
  const old = before && cleanQuiz(JSON.parse(before.text), src => storage.isImage(src, folderOf(id)));
  if (old) {
    const used = quizImages(quiz);
    await storage.remove([...quizImages(old)].filter(src => !used.has(src))).catch(console.error);
  }
  return json({ id, etag });
});

export const DELETE = handle(async request => {
  limitRate(request, 'save', 40);
  const id = idFromKey(request);
  const storage = await getStorage();
  await storage.remove([fileOf(id)]);
  // Стираем всю папку: там могли остаться картинки, которые так и не сохранили в квиз
  await storage.clear(folderOf(id));
  return json({ ok: true });
});
