import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Columns, ExternalLink, Info, Monitor, StickyNote } from 'lucide-react';
import NotesPanel from '../components/NotesPanel';
import ResourceViewer from '../viewers/ResourceViewer';
import { useToast } from '../context/ToastContext';

const LAYOUTS = [
  { id: 'resource', label: 'Resource only', icon: Monitor },
  { id: 'both', label: 'Resource and notes', icon: Columns },
  { id: 'notes', label: 'Notes only', icon: StickyNote },
];

/** Learn from a resource and take notes on it, side by side. */
const WorkspaceView = () => {
  const { id } = useParams();
  const resourceId = Number(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const container = useRef(null);
  const viewer = useRef(null);
  const notes = useRef(null);
  const shown = useRef(null);
  const location = useLocation();
  const [resource, setResource] = useState(null);
  const [progress, setProgress] = useState(0);
  const [layout, setLayout] = useState('both');
  const [viewerWidth, setViewerWidth] = useState(() => Number(localStorage.getItem('workspace-split')) || 62);
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    let stale = false;
    window.electronAPI.getResourceById(resourceId).then((data) => {
      if (stale) return;
      if (!data) { navigate('/', { replace: true }); return; }
      setResource(data);
      setProgress(data.progress || 0);
      setLayout(data.source_path ? 'both' : 'notes');
    });
    return () => { stale = true; };
  }, [resourceId]);

  useEffect(() => {
    localStorage.setItem('workspace-split', String(viewerWidth));
  }, [viewerWidth]);

  const saveProgress = async () => {
    if (progress === (resource.progress || 0)) return;
    const status = progress === 100 ? 'completed' : progress > 0 ? 'in_progress' : 'want_to_start';
    try {
      await window.electronAPI.updateResource(resourceId, { progress, status });
      setResource((current) => ({ ...current, progress, status }));
    } catch (error) {
      console.error('Error updating progress:', error);
      toast.error('Failed to update progress');
    }
  };

  const openExternally = async () => {
    const result = await window.electronAPI.openSource(resource.source_path);
    if (!result.success) toast.error(result.error);
  };

  const resize = (e) => {
    if (!resizing) return;
    const box = container.current.getBoundingClientRect();
    setViewerWidth(Math.min(80, Math.max(25, ((e.clientX - box.left) / box.width) * 100)));
  };

  const hasSource = Boolean(resource?.source_path);
  const moments = useMemo(() => (hasSource ? {
    capture: async () => viewer.current?.capture(),
    jump: (moment) => {
      setLayout((current) => (current === 'notes' ? 'both' : current));
      viewer.current?.jump(moment);
    },
  } : undefined), [hasSource]);

  // Arriving from a link inside a note or a search result: start at that place
  const moment = location.state?.moment;
  useEffect(() => {
    if (resource?.id !== resourceId) return;
    // The resource may be open already; then its viewer has to move
    if (shown.current?.id === resourceId && shown.current.key !== location.key && moment) moments?.jump(moment);
    shown.current = { id: resourceId, key: location.key };
  }, [resource?.id, resourceId, location.key]);

  if (!resource) return null;

  const addQuotes = (highlights) => {
    setLayout((current) => (current === 'resource' ? 'both' : current));
    notes.current?.addQuotes(highlights);
  };
  const viewerStart = moment && (moment.url
    ? { unit: 'web', url: moment.url, value: Number(moment.value) }
    : { ...moment, value: moment.unit === 'cfi' ? moment.value : Number(moment.value) });

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      <header className="flex items-center gap-3 px-4 py-2 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <button onClick={() => navigate(-1)} className="icon-button" title="Back" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 min-w-0 truncate font-semibold text-gray-900 dark:text-gray-100">{resource.title}</h1>

        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          Progress
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            onPointerUp={saveProgress}
            onKeyUp={saveProgress}
            onBlur={saveProgress}
            className="w-32 accent-primary-500"
          />
          <span className="w-10 tabular-nums">{progress}%</span>
        </label>

        {resource.source_path && (
          <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            {LAYOUTS.map(({ id: key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setLayout(key)}
                title={label}
                aria-label={label}
                aria-pressed={layout === key}
                className={`p-2 ${layout === key
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
        )}
        <button onClick={() => navigate(`/resource/${resourceId}`)} className="icon-button" title="Resource details" aria-label="Resource details">
          <Info className="w-5 h-5" />
        </button>
        {resource.source_path && (
          <button onClick={openExternally} className="icon-button" title="Open outside the app" aria-label="Open outside the app">
            <ExternalLink className="w-5 h-5" />
          </button>
        )}
      </header>

      <div ref={container} className="flex flex-1 min-h-0">
        {/* Hidden panes stay mounted so videos keep playing and edits are kept */}
        <div
          className="min-w-0 overflow-hidden"
          style={{
            width: { resource: '100%', both: `${viewerWidth}%`, notes: 0 }[layout],
            // Embedded pages would swallow the pointer during a drag
            pointerEvents: resizing ? 'none' : undefined,
          }}
        >
          <ResourceViewer key={resource.id} resource={resource} api={viewer} start={viewerStart} onOpenExternal={openExternally} onQuote={addQuotes} />
        </div>
        {layout === 'both' && (
          <div
            role="separator"
            aria-label="Resize panes"
            aria-orientation="vertical"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setResizing(true); }}
            onPointerMove={resize}
            onPointerUp={() => setResizing(false)}
            onPointerCancel={() => setResizing(false)}
            className="w-1.5 flex-shrink-0 cursor-col-resize bg-gray-200 dark:bg-gray-700 hover:bg-primary-400"
          />
        )}
        <div
          className={`flex-1 min-w-0 ${layout === 'resource' ? 'hidden' : 'flex'}`}
          style={{ pointerEvents: resizing ? 'none' : undefined }}
        >
          <NotesPanel key={resourceId} resourceId={resourceId} initialNoteId={Number(searchParams.get('note')) || null} openKey={location.key} moments={moments} api={notes} />
        </div>
      </div>
    </div>
  );
};

export default WorkspaceView;
