import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, ExternalLink, FolderPlus, Pencil, Play, Star, Trash2, X } from 'lucide-react';
import Cover from '../components/Cover';
import Menu from '../components/Menu';
import ResourceGrid from '../components/ResourceGrid';
import ResourceTimeline from '../components/ResourceTimeline';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { STATUSES, getCategory, tagsOf } from '../utils/categories';
import { describeResume, formatDate, formatRelative, parseResume } from '../utils/format';

const describe = (metadata) => {
  try {
    return JSON.parse(metadata).description;
  } catch {
    return null;
  }
};

const DetailView = () => {
  const { id } = useParams();
  const resourceId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { version, refresh, openForm, deleteResource } = useApp();
  const [data, setData] = useState(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let stale = false;
    const api = window.electronAPI;
    Promise.all([
      api.getResourceById(resourceId), api.getNotes({ resourceId }), api.getResourceHistory(resourceId),
      api.getRecommendations(resourceId, 4), api.getCollectionsForResource(resourceId), api.getAllCollections(),
    ]).then(([resource, notes, history, similar, collections, allCollections]) => {
      if (stale) return;
      if (!resource) { navigate('/', { replace: true }); return; }
      setData({ resource, notes, history, similar, collections, allCollections });
      setProgress(resource.progress || 0);
    }).catch((error) => {
      console.error('Error loading resource:', error);
      toast.error('This resource could not be loaded');
    });
    return () => { stale = true; };
  }, [resourceId, version]);

  if (!data) return null;
  const { resource, notes, history, similar, collections, allCollections } = data;
  const category = getCategory(resource.category);
  const about = resource.notes || describe(resource.metadata); // saved by the browser extension
  const place = describeResume(parseResume(resource));
  const others = allCollections.filter((c) => !collections.some((mine) => mine.id === c.id));

  const update = async (changes) => {
    await window.electronAPI.updateResource(resourceId, changes);
    refresh();
  };
  const saveProgress = () => {
    if (progress === (resource.progress || 0)) return;
    update({ progress, status: progress === 100 ? 'completed' : progress > 0 ? 'in_progress' : 'want_to_start' });
  };

  return (
    <div className="mx-auto max-w-5xl px-8 pb-16 pt-6">
      <button className="btn-quiet -ml-3 mb-3" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" />Back</button>

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <div>
          <Cover resource={resource} className="aspect-video w-full rounded-xl" />
          <button className="btn-primary mt-4 w-full !py-2.5 !text-base" onClick={() => navigate(`/learn/${resourceId}`)}>
            <Play className="h-4 w-4" />{place ? `Continue from ${place}` : 'Start learning'}
          </button>
          <div className="mt-2 flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => openForm(resource)}><Pencil className="h-4 w-4" />Edit</button>
            <button className="btn-secondary flex-1 !text-red-600 dark:!text-red-400" onClick={async () => { if (await deleteResource(resource)) navigate('/'); }}><Trash2 className="h-4 w-4" />Delete</button>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            {[['Category', category.label], ['Added', formatDate(resource.date_added)], ['Last changed', formatDate(resource.date_modified)], resource.date_completed && ['Completed', formatDate(resource.date_completed)]]
              .filter(Boolean).map(([name, value]) => (
                <div key={name} className="flex justify-between gap-4"><dt className="text-gray-500 dark:text-gray-400">{name}</dt><dd>{value}</dd></div>
              ))}
          </dl>
        </div>

        <div className="min-w-0 space-y-8">
          <div>
            <h1 className="break-words text-3xl font-bold leading-tight">{resource.title}</h1>
            {tagsOf(resource).length > 0 && <p className="hint mt-2">{tagsOf(resource).map((t) => `#${t}`).join('  ')}</p>}
            {about && <p className="mt-4 max-w-prose whitespace-pre-wrap break-words text-gray-700 dark:text-gray-300">{about}</p>}
          </div>

          <div className="card grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="d-status">Status</label>
              <select id="d-status" className="input" value={resource.status} onChange={(e) => update({ status: e.target.value })}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <span className="label">Your rating</span>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} className="p-0.5" aria-label={`Rate ${n} of 5`} aria-pressed={resource.rating === n} onClick={() => update({ rating: resource.rating === n ? 0 : n })}>
                    <Star className={`h-7 w-7 ${n <= (resource.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`} />
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="d-progress">Progress: <span className="tabular-nums">{progress}%</span></label>
              <input id="d-progress" type="range" min="0" max="100" value={progress} onChange={(e) => setProgress(Number(e.target.value))} onPointerUp={saveProgress} onKeyUp={saveProgress} className="w-full accent-primary-600" />
            </div>
          </div>

          {resource.source_path && (
            <div>
              <h2 className="section-title mb-2">Source</h2>
              <div className="flex items-center gap-1 rounded-lg bg-gray-100 py-1 pl-3 pr-1 dark:bg-gray-800">
                <span className="min-w-0 flex-1 truncate text-sm" title={resource.source_path}>{resource.source_path}</span>
                <button className="icon-button" title="Copy" aria-label="Copy source" onClick={() => { navigator.clipboard.writeText(resource.source_path); toast.success('Copied'); }}><Copy className="h-4 w-4" /></button>
                <button
                  className="icon-button"
                  title="Open outside the app"
                  aria-label="Open outside the app"
                  onClick={async () => {
                    const result = await window.electronAPI.openSource(resource.source_path);
                    if (!result.success) toast.error(result.error);
                  }}
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div>
            <h2 className="section-title mb-2">Notes</h2>
            {notes.length === 0 ? (
              <p className="hint">No notes yet. Start learning to write or import some.</p>
            ) : (
              <ul className="card divide-y divide-gray-200 overflow-hidden dark:divide-gray-700">
                {notes.map((note) => (
                  <li key={note.id}>
                    <button onClick={() => navigate(`/learn/${resourceId}?note=${note.id}`)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <span className="min-w-0"><span className="block truncate font-medium">{note.title}</span>{note.snippet && <span className="hint block truncate">{note.snippet}</span>}</span>
                      <span className="hint whitespace-nowrap">{formatRelative(note.date_modified)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="section-title mb-2">Collections</h2>
            <div className="flex flex-wrap items-center gap-2">
              {collections.map((c) => (
                <span key={c.id} className="flex items-center gap-1 rounded-full border border-gray-300 py-0.5 pl-3 pr-1 text-sm dark:border-gray-600">
                  <button className="hover:underline" onClick={() => navigate(`/collection/${c.id}`)}>{c.name}</button>
                  <button className="rounded-full p-1 hover:bg-gray-200 dark:hover:bg-gray-700" aria-label={`Remove from ${c.name}`} onClick={async () => { await window.electronAPI.removeResourceFromCollection(c.id, resourceId); refresh(); }}><X className="h-3 w-3" /></button>
                </span>
              ))}
              {others.length > 0 && (
                <Menu
                  label="Add to a collection"
                  icon={FolderPlus}
                  className="btn-quiet !py-1"
                  items={others.slice(0, 12).map((c) => ({ label: c.name, onClick: async () => { await window.electronAPI.addResourceToCollection(c.id, resourceId); refresh(); } }))}
                >
                  Add to a collection
                </Menu>
              )}
              {!allCollections.length && <p className="hint">You have no collections yet.</p>}
            </div>
          </div>

          <details className="group">
            <summary className="section-title cursor-pointer">Activity</summary>
            <div className="mt-4"><ResourceTimeline history={history} /></div>
          </details>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="section-title mb-3">Similar in your library</h2>
          <ResourceGrid resources={similar} />
        </section>
      )}
    </div>
  );
};

export default DetailView;
