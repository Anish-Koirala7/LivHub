import React, { useEffect, useRef, useState } from 'react';

/** A button that opens a small menu. items: [{ label, icon, onClick, danger }] */
const Menu = ({ label, icon: Icon, items, className = 'icon-button', children }) => {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button type="button" aria-label={label} title={children ? undefined : label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={className}>
        {Icon && <Icon className="h-4 w-4" />}
        {children}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-1 min-w-[12rem] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lift animate-fade-in dark:border-gray-700 dark:bg-gray-800">
          {items.filter(Boolean).map(({ label: text, icon: ItemIcon, onClick, danger }) => (
            <button
              key={text}
              role="menuitem"
              type="button"
              onClick={() => { setOpen(false); onClick(); }}
              className={`menu-item ${danger ? '!text-red-600 dark:!text-red-400' : ''}`}
            >
              {ItemIcon && <ItemIcon className="h-4 w-4" />}
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Menu;
