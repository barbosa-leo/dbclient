import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import type { UnguardedWrite } from './sqlWriteGuards';

interface UnguardedWriteDialogProps {
  writes: UnguardedWrite[];
  onCancel: () => void;
  onConfirm: () => void;
}

const REASONS: Record<UnguardedWrite['kind'], string> = {
  UPDATE: 'UPDATE sem WHERE altera todas as linhas da tabela.',
  DELETE: 'DELETE sem WHERE apaga todas as linhas da tabela.',
  TRUNCATE: 'TRUNCATE esvazia a tabela inteira.',
};

export function UnguardedWriteDialog({ writes, onCancel, onConfirm }: UnguardedWriteDialogProps) {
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
      aria-labelledby="unguarded-write-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl border border-line bg-panel p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-1">
          <h3 id="unguarded-write-title" className="text-sm font-semibold text-ink">
            Executar comandos sem WHERE?
          </h3>
          <p className="text-xs text-ink-secondary">Revise os comandos antes de continuar.</p>
        </div>
        <ul className="flex max-h-64 flex-col gap-2 overflow-auto">
          {writes.map((write, index) => (
            <li key={index} className="flex flex-col gap-1 rounded-lg border border-danger/40 bg-subtle p-2.5">
              <span className="text-xs font-medium text-danger">{REASONS[write.kind]}</span>
              <code className="whitespace-pre-wrap break-all font-mono text-[11px] text-ink">
                {write.statement.length > 300 ? `${write.statement.slice(0, 300)}...` : write.statement}
              </code>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button autoFocus variant="secondary" size="sm" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="danger" size="sm" onClick={onConfirm}>
            Executar mesmo assim
          </Button>
        </div>
      </div>
    </div>
  );
}
