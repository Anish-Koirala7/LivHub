import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext();

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};

const ICONS = {
  success: [CheckCircle2, 'text-primary-600 dark:text-primary-400'],
  error: [XCircle, 'text-red-600 dark:text-red-400'],
  info: [Info, 'text-gray-500 dark:text-gray-300'],
  warning: [AlertTriangle, 'text-amber-600 dark:text-amber-400'],
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const remove = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  /** action: { label, onClick } adds a button. */
  const show = useCallback((type, message, duration = 3500, action) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all.slice(-3), { id, type, message, action }]);
    if (duration > 0) setTimeout(() => remove(id), duration);
    return id;
  }, [remove]);

  const value = useMemo(() => ({
    remove,
    success: (...args) => show('success', ...args),
    error: (...args) => show('error', ...args),
    info: (...args) => show('info', ...args),
    warning: (...args) => show('warning', ...args),
  }), [show, remove]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-5 z-[150] flex w-96 flex-col gap-2" aria-live="polite">
        {toasts.map(({ id, type, message, action }) => {
          const [Icon, color] = ICONS[type];
          return (
            <div key={id} role={type === 'error' ? 'alert' : 'status'} className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3.5 text-sm shadow-lift animate-rise dark:border-gray-700 dark:bg-gray-800">
              <Icon className={`mt-0.5 h-5 w-5 flex-shrink-0 ${color}`} />
              <div className="min-w-0 flex-1 break-words pt-0.5">
                {message}
                {action && (
                  <div className="mt-2 flex gap-2">
                    <button className="btn-primary !px-3 !py-1" onClick={() => { remove(id); action.onClick(); }}>{action.label}</button>
                  </div>
                )}
              </div>
              <button onClick={() => remove(id)} className="icon-button -m-1 !p-1" aria-label="Dismiss"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
