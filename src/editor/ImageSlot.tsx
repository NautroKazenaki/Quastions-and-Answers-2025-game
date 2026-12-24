import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ImageSlotProps {
  label: string;
  src: string;
  busy: boolean;
  error: string;
  onPick: (file: Blob) => void;
  onRemove: () => void;
  hint?: string;
}

/** Место под картинку: выбрать файл, перетащить или вставить из буфера. */
export default function ImageSlot({ label, src, busy, error, onPick, onRemove, hint }: ImageSlotProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      data-hint={hint}
      className={`slot ${src ? 'is-full' : ''} ${over ? 'is-over' : ''}`}
      onDragOver={event => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files[0];
        if (file) onPick(file);
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = '';
        }}
      />
      {src ? (
        <>
          <img src={src} alt={label} />
          <div className="slot-tools">
            <Button onClick={() => input.current?.click()} disabled={busy}>
              <RefreshCw />
              {busy ? 'Загружаем' : 'Заменить'}
            </Button>
            <Button onClick={onRemove} disabled={busy} aria-label={`Убрать: ${label}`}>
              <X />
              Убрать
            </Button>
          </div>
        </>
      ) : (
        <button type="button" className="slot-empty" onClick={() => input.current?.click()} disabled={busy}>
          <ImagePlus />
          <span className="slot-label">{busy ? 'Загружаем' : label}</span>
          <span className="slot-hint">Выберите файл, перетащите сюда или вставьте из&nbsp;буфера</span>
        </button>
      )}
      {error && <p className="slot-error" role="alert">{error}</p>}
    </div>
  );
}
