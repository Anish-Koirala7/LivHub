import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { STATUSES } from '../utils/categories';

export const NO_FILTERS = { statuses: [], tags: [], rating: 0, from: '', to: '', sort: 'added' };

const SORTS = [
  ['added', 'Newest first'], ['oldest', 'Oldest first'], ['recent', 'Recently changed'], ['title', 'Title A to Z'],
  ['progress', 'Most progress'], ['rating', 'Highest rated'],
];

const byDate = (key, direction) => (a, b) => direction * String(a[key] || '').localeCompare(String(b[key] || ''));
const ORDER = {
  added: byDate('date_added', -1),
  oldest: byDate('date_added', 1),
  recent: byDate('date_modified', -1),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
  progress: (a, b) => (b.progress || 0) - (a.progress || 0),
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
};

export const applyFilters = (resources, filters, { tagsOf, parseDate }) => resources.filter((r) => {
  if (filters.statuses.length && !filters.statuses.includes(r.status)) return false;
  if (filters.tags.length && !tagsOf(r).some((t) => filters.tags.includes(t))) return false;
  if (filters.rating && (r.rating || 0) < filters.rating) return false;
  const added = parseDate(r.date_added);
  if (filters.from && added < new Date(`${filters.from}T00:00:00`)) return false;
  if (filters.to && added > new Date(`${filters.to}T23:59:59`)) return false;
  return true;
}).sort(ORDER[filters.sort]);

export const countFilters = (f) => f.statuses.length + f.tags.length + (f.rating ? 1 : 0) + (f.from || f.to ? 1 : 0);

const Filters = ({ filters, onChange, tags }) => {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const active = countFilters(filters);
  const set = (changes) => onChange({ ...filters, ...changes });
  const toggle = (key, value) => set({ [key]: filters[key].includes(value) ? filters[key].filter((v) => v !== value) : [...filters[key], value] });

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const option = (group, value, label) => (
    <button key={value} type="button" aria-pressed={filters[group].includes(value)} onClick={() => toggle(group, value)} className={`chip border border-gray-300 !py-1 dark:border-gray-600 ${filters[group].includes(value) ? 'chip-active' : ''}`}>{label}</button>
  );

  return (
    <div ref={root} className="relative">
      <button type="button" className="btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal className="h-4 w-4" />Filter and sort
        {active > 0 && <span className="rounded-full bg-primary-600 px-1.5 text-xs tabular-nums text-white">{active}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-96 space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-lift animate-fade-in dark:border-gray-700 dark:bg-gray-800">
          <div>
            <label className="label" htmlFor="filter-sort">Sort by</label>
            <select id="filter-sort" className="input" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
              {SORTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          <div><span className="label">Status</span><div className="flex flex-wrap gap-1.5">{STATUSES.map((s) => option('statuses', s.id, s.label))}</div></div>
          {tags.length > 0 && (
            <div><span className="label">Tags</span><div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">{tags.map((t) => option('tags', t, t))}</div></div>
          )}
          <div>
            <label className="label" htmlFor="filter-rating">Rating</label>
            <select id="filter-rating" className="input" value={filters.rating} onChange={(e) => set({ rating: Number(e.target.value) })}>
              <option value={0}>Any</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''} or more</option>)}
              <option value={5}>5 stars</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="filter-from">Added from</label><input id="filter-from" type="date" className="input" value={filters.from} onChange={(e) => set({ from: e.target.value })} /></div>
            <div><label className="label" htmlFor="filter-to">Added until</label><input id="filter-to" type="date" className="input" value={filters.to} onChange={(e) => set({ to: e.target.value })} /></div>
          </div>
          {active > 0 && <button type="button" className="btn-quiet -ml-3" onClick={() => onChange({ ...NO_FILTERS, sort: filters.sort })}>Clear filters</button>}
        </div>
      )}
    </div>
  );
};

export default Filters;
