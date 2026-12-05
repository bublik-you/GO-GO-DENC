import { useEffect, useId, useRef, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";

let openSheets = 0;
let pageOverflow = "";

export function DialogSheet({ title, label, onClose, children, headerAside, covered, back, className = "" }: {
  title: string;
  label?: string;
  onClose: () => void;
  children: ReactNode;
  headerAside?: ReactNode;
  covered?: boolean;
  back?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    if (openSheets++ === 0) {
      pageOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }

    return () => {
      dialog.close();
      if (--openSheets === 0) document.body.style.overflow = pageOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => { ref.current?.scrollTo(0, 0); }, [title]);

  return (
    <dialog ref={ref} className={`dialog-sheet ${className}`} aria-labelledby={titleId} aria-hidden={covered || undefined}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="sheet-surface">
        <div className="sheet-heading">
          {back && <button type="button" className="icon-button sheet-close sheet-back" aria-label="Закрыть урок и вернуться назад" onClick={onClose}>
            <ArrowLeft size={21} aria-hidden="true" />
          </button>}
          <div>
            {label && <span className="demo-label">{label}</span>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <div className="sheet-controls">
            {headerAside}
            {!back && <button type="button" className="icon-button sheet-close" aria-label="Закрыть" onClick={onClose}>
              <X size={21} />
            </button>}
          </div>
        </div>
        {children}
      </div>
    </dialog>
  );
}
