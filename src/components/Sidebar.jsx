import React from 'react';
import { NavLink } from 'react-router-dom';
import { Folder, Keyboard, LibraryBig, LineChart, Moon, Plus, Search, Settings, StickyNote, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

const LINKS = [
  { to: '/', label: 'Library', icon: LibraryBig },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/collections', label: 'Collections', icon: Folder },
  { to: '/dashboard', label: 'Progress', icon: LineChart },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const Sidebar = () => {
  const { theme, toggleTheme, openForm, openSearch, openShortcuts } = useApp();
  return (
    <aside className="flex w-56 flex-shrink-0 flex-col border-r border-gray-200 bg-gray-100 p-3 dark:border-gray-800 dark:bg-gray-950">
      <div className="px-2 pb-4 pt-3 text-lg font-bold tracking-tight">
        Resource<span className="text-primary-600 dark:text-primary-400">Hub</span>
      </div>
      <button className="btn-primary mb-2 w-full" onClick={() => openForm()}><Plus className="h-4 w-4" />Add resource</button>
      <button
        onClick={openSearch}
        className="mb-4 flex w-full items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-500 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400 dark:hover:border-gray-500"
      >
        <Search className="h-4 w-4" />Search
        <kbd className="ml-auto font-sans text-xs">Ctrl K</kbd>
      </button>
      <nav className="space-y-0.5">
        {LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-white text-primary-700 shadow-card dark:bg-gray-800 dark:text-primary-300'
                : 'text-gray-600 hover:bg-gray-200/70 dark:text-gray-300 dark:hover:bg-gray-800/60'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />{label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex gap-1">
        <button className="icon-button" onClick={toggleTheme} title={theme === 'light' ? 'Dark theme' : 'Light theme'} aria-label={theme === 'light' ? 'Dark theme' : 'Light theme'}>
          {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
        </button>
        <button className="icon-button" onClick={openShortcuts} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts"><Keyboard className="h-[18px] w-[18px]" /></button>
      </div>
    </aside>
  );
};

export default Sidebar;
