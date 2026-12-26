import React from 'react';

/** The frame every page shares: title, optional actions, then content. */
export const Page = ({ title, subtitle, actions, children, width = 'max-w-6xl' }) => (
  <div className={`mx-auto ${width} px-8 pb-16 pt-8`}>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">{title}</h1>
        {subtitle && <p className="hint mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    {children}
  </div>
);

export const EmptyState = ({ icon: Icon, title, children, action }) => (
  <div className="rounded-2xl border border-dashed border-gray-300 px-8 py-16 text-center dark:border-gray-700">
    {Icon && <Icon className="mx-auto mb-4 h-10 w-10 text-primary-500" strokeWidth={1.5} />}
    <h2 className="text-lg font-semibold">{title}</h2>
    {children && <p className="hint mx-auto mt-1 max-w-md">{children}</p>}
    {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
  </div>
);
