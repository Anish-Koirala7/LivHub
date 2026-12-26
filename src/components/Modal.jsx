import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Built on <dialog>: keeps focus inside, closes with Esc and sits above everything. */
const Modal = ({ title, onClose, children, footer, size = 'max-w-lg' }) => {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => e.target === dialog.current && onClose()}
      className={`m-auto w-[calc(100%-3rem)] ${size} max-h-[88vh] overflow-hidden rounded-2xl bg-white p-0 text-gray-900 shadow-2xl animate-rise dark:bg-gray-800 dark:text-gray-100`}
    >
      <div className="flex max-h-[88vh] flex-col">
        <header className="flex items-center justify-between gap-4 px-6 pb-2 pt-5">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="icon-button -mr-2" aria-label="Close"><X className="w-5 h-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 pb-6 pt-2">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4 dark:border-gray-700">{footer}</footer>}
      </div>
    </dialog>
  );
};

export default Modal;
