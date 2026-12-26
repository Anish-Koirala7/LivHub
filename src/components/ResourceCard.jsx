import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Info, MoreHorizontal, Pencil, RotateCcw, Star, Trash2 } from 'lucide-react';
import Cover from './Cover';
import Menu from './Menu';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { getCategory, sourceLabel, tagsOf } from '../utils/categories';
import { describeResume, formatRelative, parseResume } from '../utils/format';

/** extraActions: more menu items. selected: undefined unless choosing several. */
const ResourceCard = ({ resource, extraActions = [], selected, onToggle }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { openForm, deleteResource, refresh } = useApp();
  const choosing = selected !== undefined;
  const done = resource.status === 'completed';
  const place = !done && describeResume(parseResume(resource));
  const open = () => (choosing ? onToggle(resource.id) : navigate(`/learn/${resource.id}`));

  const setStatus = async (status) => {
    await window.electronAPI.updateResource(resource.id, { status });
    toast.success(done ? 'Marked as not finished' : 'Marked as completed');
    refresh();
  };
  const openOutside = async () => {
    const result = await window.electronAPI.openSource(resource.source_path);
    if (!result.success) toast.error(result.error);
  };

  return (
    <article className={`group relative flex flex-col rounded-xl border bg-white transition-shadow hover:shadow-lift dark:bg-gray-800 ${
      selected ? 'border-primary-500 ring-2 ring-primary-500' : 'border-gray-200 dark:border-gray-700/70'
    }`}
    >
      <button type="button" onClick={open} tabIndex={-1} aria-hidden="true" className="relative block">
        <Cover resource={resource} className="aspect-video w-full rounded-t-xl" />
        {place && (
          <span className="absolute bottom-2 right-2 rounded-md bg-gray-950/80 px-2 py-0.5 text-xs font-medium tabular-nums text-white">{place}</span>
        )}
        {done && (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-primary-600 px-2 py-0.5 text-xs font-medium text-white"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span>
        )}
        {resource.progress > 0 && !done && (
          <span className="absolute inset-x-0 bottom-0 h-1 bg-gray-950/30"><span className="block h-full bg-primary-400" style={{ width: `${resource.progress}%` }} /></span>
        )}
      </button>
      {choosing && (
        <input type="checkbox" checked={selected} onChange={() => onToggle(resource.id)} aria-label={`Select ${resource.title}`} className="absolute left-3 top-3 h-5 w-5 accent-primary-600" />
      )}
      <div className="flex flex-1 items-start gap-1 p-4 pr-2">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={open} className="line-clamp-2 text-left font-semibold leading-snug hover:text-primary-700 dark:hover:text-primary-300" title={resource.title}>
            {resource.title}
          </button>
          <p className="mt-1.5 flex items-center gap-1.5 truncate text-sm text-gray-500 dark:text-gray-400">
            <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: getCategory(resource.category).color }} title={getCategory(resource.category).label} />
            <span className="truncate">{[sourceLabel(resource.source_path), formatRelative(resource.date_added)].filter(Boolean).join(' · ')}</span>
            {resource.rating > 0 && <span className="ml-auto flex items-center gap-0.5 tabular-nums"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{resource.rating}</span>}
          </p>
          {tagsOf(resource).length > 0 && (
            <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">{tagsOf(resource).map((t) => `#${t}`).join('  ')}</p>
          )}
        </div>
        <Menu
          label={`More actions for ${resource.title}`}
          icon={MoreHorizontal}
          items={[
            { label: 'Details', icon: Info, onClick: () => navigate(`/resource/${resource.id}`) },
            { label: 'Edit', icon: Pencil, onClick: () => openForm(resource) },
            done
              ? { label: 'Not finished yet', icon: RotateCcw, onClick: () => setStatus('in_progress') }
              : { label: 'Mark completed', icon: CheckCircle2, onClick: () => setStatus('completed') },
            resource.source_path && { label: 'Open outside the app', icon: ExternalLink, onClick: openOutside },
            ...extraActions.map((a) => ({ ...a, onClick: () => a.onClick(resource) })),
            { label: 'Delete', icon: Trash2, danger: true, onClick: () => deleteResource(resource) },
          ]}
        />
      </div>
    </article>
  );
};

export default ResourceCard;
