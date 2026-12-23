import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';

interface ConfirmDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ open, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog" onClose={onCancel} aria-labelledby="reset-title">
      <h2 id="reset-title" className="dialog-title">Начать заново?</h2>
      <p className="dialog-note">Очки и сыгранные вопросы сотрутся, вернуть их не получится.</p>
      <div className="dialog-actions">
        <Button variant="outline" size="lg" onClick={onCancel}>Играть дальше</Button>
        <Button size="lg" onClick={onConfirm}>Начать заново</Button>
      </div>
    </dialog>
  );
}
