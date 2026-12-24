import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ShareDialogProps {
  open: boolean;
  playUrl: string;
  editUrl: string;
  /** Чего ещё не хватает, если не хватает. */
  warning: string;
  onClose: () => void;
}

function LinkField({ label, note, url }: { label: string; note: string; url: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    input.current?.select();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="link">
      <p className="link-label">{label}</p>
      <p className="link-note">{note}</p>
      <div className="link-row">
        <input ref={input} readOnly value={url} aria-label={label} onFocus={event => event.target.select()} />
        <Button onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Скопировано' : 'Скопировать'}
        </Button>
      </div>
    </div>
  );
}

export default function ShareDialog({ open, playUrl, editUrl, warning, onClose }: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog share" onClose={onClose} aria-labelledby="share-title">
      <h2 id="share-title" className="dialog-title">Квиз сохранён</h2>
      {warning && <p className="share-warning">{warning}</p>}
      <LinkField label="Ссылка для игры" note="Откройте её на телевизоре или отправьте друзьям." url={playUrl} />
      <LinkField
        label="Ссылка для правок"
        note="Сохраните её для себя. По ней любой может изменить квиз и увидеть ответы."
        url={editUrl}
      />
      <div className="dialog-actions">
        <a className="btn btn-solid btn-lg" href={playUrl} target="_blank" rel="noreferrer">Играть</a>
        <Button variant="outline" size="lg" onClick={onClose}>Вернуться к вопросам</Button>
      </div>
    </dialog>
  );
}
