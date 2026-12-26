import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Folder, Highlighter, LibraryBig, LineChart, Plus, Search, Settings, StickyNote } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategory, sourceLabel } from '../utils/categories';

/** One search for resources, notes, collections and pages. */
const SearchPalette = ({ onClose }) => {
  const navigate = useNavigate();
  const { openForm } = useApp();
  const dialog = useRef(null);
  const list = useRef(null);
  const [query, setQuery] = useState('');
  const [library, setLibrary] = useState({ resources: [], collections: [] });
  const [notes, setNotes] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    dialog.current.showModal();
    Promise.all([window.electronAPI.getAllResources(), window.electronAPI.getAllCollections()])
      .then(([resources, collections]) => setLibrary({ resources, collections }));
  }, []);

  useEffect(() => {
    setActive(0);
    const text = query.trim();
    let stale = false;
    const timer = setTimeout(async () => {
      const [found, marked] = await Promise.all([
        window.electronAPI.getNotes(text ? { query: text } : {}),
        text ? window.electronAPI.searchHighlights(text) : [],
      ]);
      if (stale) return;
      setNotes(found.slice(0, text ? 8 : 3));
      setHighlights(marked.slice(0, 5));
    }, 100);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  const groups = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (...texts) => {
      const text = texts.filter(Boolean).join(' ').toLowerCase();
      return words.every((w) => text.includes(w));
    };
    const go = (path, state) => () => { onClose(); navigate(path, { state }); };
    const score = (r) => (words.length && r.title.toLowerCase().startsWith(words[0]) ? 0 : 1);
    const pages = [
      ['Library', '/', LibraryBig], ['Notes vault', '/notes', StickyNote], ['Collections', '/collections', Folder],
      ['Progress and goals', '/dashboard', LineChart], ['Settings and backups', '/settings', Settings],
    ].map(([title, path, icon]) => ({ id: path, title, icon, run: go(path) }));
    return [
      { name: words.length ? 'Resources' : 'Recent resources', items: library.resources
        .filter((r) => matches(r.title, r.tags, r.notes, r.source_path)).sort((a, b) => score(a) - score(b))
        .slice(0, words.length ? 8 : 5)
        .map((r) => ({ id: `r${r.id}`, title: r.title, detail: sourceLabel(r.source_path), icon: getCategory(r.category).icon, color: getCategory(r.category).color, run: go(`/learn/${r.id}`) })) },
      { name: words.length ? 'Notes' : 'Recent notes', items: notes.map((n) => ({
        id: `n${n.id}`, title: n.title, detail: n.snippet?.replace(/\s+/g, ' ') || n.resource_title, icon: StickyNote,
        run: go(n.resource_id ? `/learn/${n.resource_id}?note=${n.id}` : `/notes?note=${n.id}`),
      })) },
      { name: 'Highlights', items: highlights.map((h) => ({
        id: `h${h.uid}`, title: h.text, detail: [h.resource_title, h.label].filter(Boolean).join(' · '), icon: Highlighter,
        run: go(`/learn/${h.resource_id}`, { moment: { unit: h.unit, value: h.value, highlight: h.uid } }),
      })) },
      { name: 'Collections', items: words.length ? library.collections.filter((c) => matches(c.name)).slice(0, 5)
        .map((c) => ({ id: `c${c.id}`, title: c.name, icon: Folder, color: c.color, run: go(`/collection/${c.id}`) })) : [] },
      { name: 'Go to', items: [{ id: 'add', title: 'Add a resource', icon: Plus, run: () => openForm() }, ...pages].filter((p) => matches(p.title)) },
    ].filter((g) => g.items.length);
  }, [query, library, notes, highlights]);

  const flat = groups.flatMap((g) => g.items);

  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => e.target === dialog.current && onClose()}
      className="mx-auto mt-[12vh] w-[calc(100%-3rem)] max-w-2xl overflow-hidden rounded-2xl bg-white p-0 text-gray-900 shadow-2xl animate-rise dark:bg-gray-800 dark:text-gray-100"
    >
      <div className="flex items-center gap-3 border-b border-gray-200 px-5 dark:border-gray-700">
        <Search className="h-5 w-5 text-gray-500" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-label="Search everything"
          placeholder="Search resources, notes and collections"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === 'Enter') { e.preventDefault(); flat[active]?.run(); }
          }}
          className="w-full bg-transparent py-4 text-lg outline-none placeholder:text-gray-500"
        />
      </div>
      <div ref={list} id="search-results" role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
        {flat.length === 0 && <p className="hint p-6 text-center">Nothing matches “{query}”.</p>}
        {groups.map((group) => (
          <div key={group.name}>
            <div className="px-3 pb-1 pt-3 text-xs font-semibold text-gray-500 dark:text-gray-400">{group.name}</div>
            {group.items.map((item) => {
              const index = flat.indexOf(item);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  role="option"
                  tabIndex={-1}
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={item.run}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${index === active ? 'bg-primary-100 dark:bg-primary-900' : ''}`}
                >
                  <Icon className="h-4 w-4 flex-shrink-0 text-gray-500 dark:text-gray-400" style={{ color: item.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    {item.detail && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{item.detail}</span>}
                  </span>
                  {index === active && <CornerDownLeft className="h-4 w-4 text-gray-500" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </dialog>
  );
};

export default SearchPalette;
