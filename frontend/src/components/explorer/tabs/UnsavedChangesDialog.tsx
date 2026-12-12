import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

interface UnsavedChangesDialogProps {
  tabLabels: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function UnsavedChangesDialog({ tabLabels, onCancel, onConfirm }: UnsavedChangesDialogProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="unsaved-changes-title"
      aria-describedby="unsaved-changes-description"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-line bg-panel p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-1">
          <h3 id="unsaved-changes-title" className="text-sm font-semibold text-ink">
            Descartar alterações não salvas?
          </h3>
          <p id="unsaved-changes-description" className="text-xs text-ink-secondary">
            {tabLabels.length === 1
              ? 'Esta aba tem alterações que ainda não foram salvas no banco:'
              : 'Estas abas têm alterações que ainda não foram salvas no banco:'}
          </p>
        </div>
        <ul className="flex max-h-48 flex-col gap-1 overflow-auto">
          {tabLabels.map((label, index) => (
            <li
              key={`${label}-${index}`}
              className="truncate rounded-md bg-subtle px-2.5 py-1.5 font-mono text-[11px] text-ink"
            >
              {label}
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button autoFocus variant="secondary" size="sm" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="danger" size="sm" onClick={onConfirm}>
            Descartar alterações
          </Button>
        </div>
      </div>
    </div>
  );
}
