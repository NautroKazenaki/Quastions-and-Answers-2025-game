const MAX_SIDE = 1600;
const MAX_BYTES = 900_000;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

/**
 * Уменьшает картинку до размеров телевизора. Заодно пропадают данные камеры,
 * в том числе место съёмки.
 */
export async function shrink(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Не получилось прочитать картинку. Подойдут JPG, PNG и WebP.');
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));

  for (let quality = 0.84; ; quality -= 0.12) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = await encode(canvas, 'image/webp', quality);
    if (blob?.type !== 'image/webp') {
      // Safari не умеет сохранять WebP, а у JPEG нет прозрачности
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = 'source-over';
      blob = await encode(canvas, 'image/jpeg', quality);
    }
    if (blob && (blob.size <= MAX_BYTES || quality < 0.4)) return blob;
    scale *= 0.85;
  }
}
