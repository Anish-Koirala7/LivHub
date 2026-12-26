import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, CheckSquare, Import, LibraryBig, ListVideo, Play, Plus, Search, StickyNote } from 'lucide-react';
import Cover from '../components/Cover';
import Filters, { NO_FILTERS, applyFilters, countFilters } from '../components/Filters';
import Menu from '../components/Menu';
import ResourceGrid from '../components/ResourceGrid';
import { EmptyState, Page } from '../components/Page';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, STATUSES, tagsOf } from '../utils/categories';
import { describeResume, parseDate, parseResume, plural } from '../utils/format';
import { categoryForFile } from '../utils/viewer';

const ContinueCard = ({ resource }) => {
  const navigate = useNavigate();
  const place = describeResume(parseResume(resource));
  return (
    <button onClick={() => navigate(`/learn/${resource.id}`)} className="card group flex w-full items-center gap-4 p-3 text-left transition-shadow hover:shadow-lift">
      <Cover resource={resource} className="h-20 w-32 flex-shrink-0 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-semibold leading-snug">{resource.title}</span>
        <span className="mt-1 block text-sm text-gray-500 dark:text-gray-400">{place ? `Continue from ${place}` : `${resource.progress}% done`}</span>
        <span className="mt-2 block h-1 rounded-full bg-gray-200 dark:bg-gray-700"><span className="block h-full rounded-full bg-primary-500" style={{ width: `${resource.progress}%` }} /></span>
      </span>
      <Play className="mr-2 h-5 w-5 flex-shrink-0 text-primary-600 dark:text-primary-400" />
    </button>
  );
};

const LibraryView = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { version, refresh, openForm, openImport, confirm } = useApp();
  const [resources, setResources] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [notes, setNotes] = useState([]);
  const [selected, setSelected] = useState(null); // null = not choosing
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    window.electronAPI.getAllResources().then(setResources).catch((error) => {
      console.error('Error loading resources:', error);
      setResources([]);
      toast.error('Your library could not be loaded');
    });
  }, [version]);

  useEffect(() => {
    const text = query.trim();
    if (!text) { setNotes([]); return undefined; }
    let stale = false;
    const timer = setTimeout(async () => {
      const found = await window.electronAPI.getNotes({ query: text });
      if (!stale) setNotes(found);
    }, 150);
    return () => { stale = true; clearTimeout(timer); };
  }, [query, version]);

  const tags = useMemo(() => [...new Set((resources || []).flatMap(tagsOf))].sort(), [resources]);
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matching = (resources || []).filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      const text = `${r.title} ${r.notes || ''} ${r.tags || ''} ${r.source_path || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return applyFilters(matching, filters, { tagsOf, parseDate });
  }, [resources, query, category, filters]);

  const searching = Boolean(query.trim()) || category !== 'all' || countFilters(filters) > 0;
  const continuing = useMemo(() => (resources || [])
    .filter((r) => r.status !== 'completed' && (r.status === 'in_progress' || r.resume))
    .sort((a, b) => String(b.date_modified).localeCompare(String(a.date_modified))).slice(0, 3), [resources]);

  const toggle = useCallback((id) => setSelected((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id])), []);

  const setStatus = async (status) => {
    for (const id of selected) await window.electronAPI.updateResource(id, { status });
    toast.success(`${plural(selected.length, 'resource')} updated`);
    setSelected(null);
    refresh();
  };
  const deleteSelected = async () => {
    const sure = await confirm({
      title: `Delete ${plural(selected.length, 'resource')}?`,
      message: 'They will be removed from your library, with their highlights. Their notes stay in your notes vault, and files on your computer are not touched.',
      action: 'Delete',
    });
    if (!sure) return;
    for (const id of selected) await window.electronAPI.deleteResource(id);
    toast.success(`${plural(selected.length, 'resource')} deleted`);
    setSelected(null);
    refresh();
  };

  const onDrop = async (e) => {
    e.preventDefault();
    setDragging(false);
    let added = 0;
    let known = 0;
    for (const file of Array.from(e.dataTransfer.files)) {
      const path = window.electronAPI.getPathForFile(file);
      if (!path) continue;
      if (await window.electronAPI.findBySource(path)) { known++; continue; }
      await window.electronAPI.createResource({
        title: file.name.replace(/\.[^.]+$/, ''), type: 'file', source_type: 'file', source_path: path, category: categoryForFile(path), tags: [],
      });
      added++;
    }
    if (added) { toast.success(`${plural(added, 'file')} added`); refresh(); }
    if (known) toast.info(`${plural(known, 'file')} already in your library`);
  };

  if (!resources) return null;

  return (
    <div
      className="relative min-h-full"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
      onDrop={onDrop}
    >
      <Page
        title="Library"
        subtitle={resources.length ? plural(resources.length, 'resource') : undefined}
        actions={resources.length > 0 && (
          <>
            <Menu
              label="Import"
              icon={Import}
              className="btn-secondary"
              items={[
                { label: 'YouTube playlist', icon: ListVideo, onClick: () => openImport('playlist') },
                { label: 'Browser bookmarks', icon: Bookmark, onClick: () => openImport('bookmarks') },
              ]}
            >
              Import
            </Menu>
            <button className="btn-secondary" aria-pressed={Boolean(selected)} onClick={() => setSelected(selected ? null : [])}>
              <CheckSquare className="h-4 w-4" />{selected ? 'Stop selecting' : 'Select'}
            </button>
          </>
        )}
      >
        {resources.length === 0 ? (
          <EmptyState
            icon={LibraryBig}
            title="Your library is empty"
            action={(
              <>
                <button className="btn-primary" onClick={() => openForm()}><Plus className="h-4 w-4" />Add a resource</button>
                <button className="btn-secondary" onClick={() => openImport('playlist')}>Import a playlist</button>
                <button className="btn-secondary" onClick={() => openImport('bookmarks')}>Import bookmarks</button>
              </>
            )}
          >
            Save courses, videos, books and articles here, then learn from them with your notes alongside. You can also drop files anywhere on this page.
          </EmptyState>
        ) : (
          <>
            {continuing.length > 0 && !searching && !selected && (
              <section className="mb-9">
                <h2 className="section-title mb-3">Continue</h2>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-4">
                  {continuing.map((r) => <ContinueCard key={r.id} resource={r} />)}
                </div>
              </section>
            )}

            <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-3">
              <div className="flex flex-wrap gap-1">
                {[{ id: 'all', label: 'All' }, ...CATEGORIES].map(({ id, label }) => (
                  <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)} className={`chip ${category === id ? 'chip-active' : ''}`}>{label}</button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <div className="relative w-64">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input id="library-search" type="search" aria-label="Search the library and notes" placeholder="Search library and notes" value={query} onChange={(e) => setQuery(e.target.value)} className="input !pl-9" />
                </div>
                <Filters filters={filters} onChange={setFilters} tags={tags} />
              </div>
            </div>

            {selected && (
              <div className="sticky top-3 z-30 mb-5 flex flex-wrap items-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-white shadow-lift dark:bg-gray-700">
                <span className="mr-auto text-sm font-medium">{selected.length ? `${selected.length} selected` : 'Click cards to select them'}</span>
                <button className="rounded-lg px-3 py-1.5 text-sm hover:bg-white/10" onClick={() => setSelected(selected.length === shown.length ? [] : shown.map((r) => r.id))}>
                  {selected.length === shown.length ? 'Select none' : `Select all ${shown.length}`}
                </button>
                {selected.length > 0 && (
                  <>
                    {STATUSES.map((s) => <button key={s.id} className="rounded-lg px-3 py-1.5 text-sm hover:bg-white/10" onClick={() => setStatus(s.id)}>{s.label}</button>)}
                    <button className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold hover:bg-red-700" onClick={deleteSelected}>Delete</button>
                  </>
                )}
              </div>
            )}

            {shown.length > 0
              ? <ResourceGrid key={`${category}${query}`} resources={shown} selected={selected} onToggle={toggle} />
              : notes.length === 0 && (
                <EmptyState icon={Search} title="Nothing matches" action={<button className="btn-secondary" onClick={() => { setQuery(''); setCategory('all'); setFilters(NO_FILTERS); }}>Show everything</button>}>
                  Try fewer words, or clear the filters.
                </EmptyState>
              )}

            {notes.length > 0 && (
              <section className="mt-10">
                <h2 className="section-title mb-3">In your notes</h2>
                <ul className="card divide-y divide-gray-200 overflow-hidden dark:divide-gray-700">
                  {notes.slice(0, 20).map((note) => (
                    <li key={note.id}>
                      <button onClick={() => navigate(note.resource_id ? `/learn/${note.resource_id}?note=${note.id}` : `/notes?note=${note.id}`)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <StickyNote className="mt-0.5 h-4 w-4 flex-shrink-0 text-gray-500" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{note.title}</span>
                          <span className="hint block truncate">{[note.resource_title, note.snippet].filter(Boolean).join(' · ')}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Page>
      {dragging && (
        <div className="pointer-events-none fixed inset-4 left-60 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary-500 bg-primary-50/90 text-xl font-semibold text-primary-800 dark:bg-gray-900/90 dark:text-primary-200">
          Drop files to add them to your library
        </div>
      )}
    </div>
  );
};

export default LibraryView;
