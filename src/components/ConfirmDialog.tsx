import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  note: string;
  cancel: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ open, title, note, cancel, confirm, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog" onClose={onCancel} aria-labelledby={titleId}>
      <h2 id={titleId} className="dialog-title">{title}</h2>
      <p className="dialog-note">{note}</p>
      <div className="dialog-actions">
        <Button variant="outline" size="lg" onClick={onCancel}>{cancel}</Button>
        <Button size="lg" onClick={onConfirm}>{confirm}</Button>
      </div>
    </dialog>
  );
}
