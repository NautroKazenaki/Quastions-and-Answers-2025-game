import { createHash } from 'node:crypto';
import { HttpError, handle, idFromKey, json, limitRate, readBody } from '../server/http.js';
import { getStorage } from '../server/storage.js';

/** Тип смотрим по содержимому: имени файла и заголовку верить нельзя. */
function detect(bytes: Uint8Array): { ext: string; type: string } | null {
  const starts = (...head: number[]) => head.every((byte, i) => bytes[i] === byte);
  if (starts(0xff, 0xd8, 0xff)) return { ext: 'jpg', type: 'image/jpeg' };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { ext: 'png', type: 'image/png' };
  const text = String.fromCharCode(...bytes.slice(0, 12));
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return { ext: 'webp', type: 'image/webp' };
  return null;
}

/** Браузер присылает уже сжатую картинку, обычно 100-300 КБ. */
export const POST = handle(async request => {
  limitRate(request, 'image', 150);
  const id = idFromKey(request);
  const bytes = await readBody(request, 1_000_000);
  const kind = detect(bytes);
  if (!kind) throw new HttpError(415, 'Это не картинка');
  const name = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
  const storage = await getStorage();
  const src = await storage.saveImage(`images/${id}/${name}.${kind.ext}`, bytes, kind.type);
  return json({ src });
});
