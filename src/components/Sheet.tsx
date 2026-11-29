import { X } from 'lucide-react';
import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';

const supportsClosedBy =
  typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

function isOutsideDialog(event: PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Right-hand sheet built on the native <dialog> element opened with showModal():
 * the browser provides focus containment, Esc to close, an inert page, and returns focus
 * to the opener. Guards unmount cleanup so browser Back navigation never double-fires `onClose`.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const unmountingRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    unmountingRef.current = false;
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      unmountingRef.current = true;
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="sheet"
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = '';
        if (!unmountingRef.current) onClose();
      }}
      onPointerDown={(e) => {
        if (supportsClosedBy || !ref.current) return;
        pressedOutsideRef.current = e.target === ref.current && isOutsideDialog(e, ref.current);
      }}
      onPointerUp={(e) => {
        if (supportsClosedBy || !ref.current) return;
        if (pressedOutsideRef.current && e.target === ref.current && isOutsideDialog(e, ref.current)) {
          ref.current.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h1 id={titleId} className="font-mono text-lg font-bold tracking-tight">
            {title}
          </h1>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="btn btn-secondary btn-sm"
            aria-label={t('common.close')}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </dialog>
  );
}
