import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CornerUpLeft, Download, StickyNote, Trash2 } from 'lucide-react';
import RichTextEditor from './RichTextEditor';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';

const PdfViewer = lazy(() => import('../viewers/PdfViewer'));

const SAVE_DELAY = 700;

/**
 * One open note. Mount with key={note.id} so every note gets its own editor.
 * previous: { title, open } when it was reached through a link. flushRef: ref to save at once.
 */
const NoteViewer = ({ note, resources, onBack, previous, onSaved, onDelete, moments, onOpenNote, onOpenLink, editorApi, flushRef }) => {
  const toast = useToast();
  const { version } = useApp();
  const [backlinks, setBacklinks] = useState([]);
  const [title, setTitle] = useState(note.title);
  const [resourceId, setResourceId] = useState(note.resource_id);
  const [saveState, setSaveState] = useState('saved');
  const pending = useRef(null);
  const timer = useRef(null);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const updates = pending.current;
    if (!updates) return;
    pending.current = null;
    try {
      await window.electronAPI.updateNote(note.id, updates);
      if (!pending.current) setSaveState('saved');
      onSavedRef.current?.(note.id, updates);
    } catch (error) {
      console.error('Error saving note:', error);
      // Keep the edit so the next change or close retries it
      pending.current = { ...updates, ...pending.current };
      setSaveState('error');
    }
  }, [note.id]);

  useEffect(() => {
    flushRef.current = flush;
    return () => { if (flushRef.current === flush) flushRef.current = null; };
  }, [flush, flushRef]);

  useEffect(() => {
    let stale = false;
    window.electronAPI.getBacklinks(note.id)
      .then((found) => { if (!stale) setBacklinks(found); })
      .catch((error) => console.error('Error loading links to this note:', error));
    return () => { stale = true; };
  }, [note.id, version]);

  const queue = (updates) => {
    pending.current = { ...pending.current, ...updates };
    setSaveState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  };

  useEffect(() => {
    const saveBeforeClose = () => {
      if (pending.current) window.electronAPI.updateNoteSync(note.id, pending.current);
      pending.current = null;
    };
    window.addEventListener('beforeunload', saveBeforeClose);
    return () => {
      window.removeEventListener('beforeunload', saveBeforeClose);
      flush();
    };
  }, [note.id, flush]);

  const handleExport = async () => {
    try {
      await flush();
      const result = await window.electronAPI.exportNote(note.id);
      if (result.success) toast.success(`Exported to ${result.path}`);
    } catch (error) {
      console.error('Error exporting note:', error);
      toast.error('Could not export this note');
    }
  };

  const fileUrl = `rhfile://note/${note.id}`;

  return (
    <div className="flex flex-col flex-1 min-w-0 min-h-0 bg-white dark:bg-gray-800">
      <div className="px-4 pt-3 pb-2 border-b border-gray-200 dark:border-gray-700">
        {previous && (
          <button onClick={previous.open} className="mb-1 flex max-w-full items-center gap-1.5 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300">
            <CornerUpLeft className="h-3.5 w-3.5 flex-shrink-0" /><span className="truncate">Back to {previous.title}</span>
          </button>
        )}
        <div className="flex items-center gap-1">
          {onBack && (
            <button onClick={onBack} title="All notes" aria-label="All notes" className="icon-button -ml-2">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              queue({ title: e.target.value.trim() || 'Untitled' });
            }}
            aria-label="Note title"
            placeholder="Untitled"
            className="flex-1 min-w-0 text-lg font-semibold bg-transparent focus:outline-none text-gray-900 dark:text-gray-100"
          />
          <span role="status" className={`text-xs whitespace-nowrap ${saveState === 'error' ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'}`}>
            {{ saved: 'Saved', saving: 'Saving…', error: 'Not saved' }[saveState]}
          </span>
          <button onClick={handleExport} title="Export" aria-label="Export note" className="icon-button">
            <Download className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete({ ...note, title, linkedFrom: backlinks.length })} title="Delete" aria-label="Delete note" className="icon-button hover:!text-red-600">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
        <label className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-gray-400">
          Linked to
          <select
            value={resourceId || ''}
            onChange={(e) => {
              const value = e.target.value ? Number(e.target.value) : null;
              setResourceId(value);
              queue({ resource_id: value });
            }}
            className="min-w-0 max-w-full truncate bg-transparent dark:bg-gray-800 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500 rounded"
          >
            <option value="">No resource</option>
            {resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </label>
      </div>

      {note.kind === 'note' && <RichTextEditor note={{ ...note, resource_id: resourceId }} initialContent={note.content} onChange={queue} moments={moments} onOpenNote={onOpenLink} api={editorApi} />}
      {note.kind === 'pdf' && (
        <div className="flex-1 min-h-0">
          <Suspense fallback={null}><PdfViewer url={fileUrl} onError={() => toast.error('This PDF could not be opened')} /></Suspense>
        </div>
      )}
      {note.kind === 'image' && (
        <div className="flex-1 min-h-0 overflow-auto p-4">
          <img src={fileUrl} alt={title} className="max-w-full mx-auto" />
        </div>
      )}

      {backlinks.length > 0 && (
        <section aria-label="Linked from" className="max-h-32 overflow-y-auto border-t border-gray-200 px-4 py-2 dark:border-gray-700">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400">Linked from</h3>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {backlinks.map((link) => (
              <li key={link.id} className="min-w-0 max-w-full">
                <button onClick={() => onOpenNote(link.id)} className="flex max-w-full items-center gap-1.5 text-sm text-primary-700 hover:underline dark:text-primary-300">
                  <StickyNote className="h-3.5 w-3.5 flex-shrink-0" /><span className="truncate">{link.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default NoteViewer;
