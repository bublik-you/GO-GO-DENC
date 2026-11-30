import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function DialogSheet({ title, label, onClose, children, className = "" }: {
  title: string;
  label?: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => { ref.current?.scrollTo(0, 0); }, [title]);

  return (
    <dialog ref={ref} className={`dialog-sheet ${className}`} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="sheet-surface">
        <div className="sheet-heading">
          <div>
            {label && <span className="demo-label">{label}</span>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button type="button" className="icon-button sheet-close" aria-label="Закрыть" onClick={onClose}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
