import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Download, FileText, FileType2, Image as ImageIcon, Plus, Search, Upload } from 'lucide-react';
import NoteViewer from './NoteViewer';
import ConfirmDialog from './ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { formatNoteDate } from '../utils/viewer';

const KIND_ICONS = { note: FileText, pdf: FileType2, image: ImageIcon };

/**
 * Notes list plus the open note.
 * With a resourceId it shows that resource's notes; without one, the whole vault.
 * split: list and note side by side instead of one at a time.
 */
const NotesPanel = ({ resourceId, initialNoteId, split = false }) => {
  const toast = useToast();
  const [notes, setNotes] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [resources, setResources] = useState([]);
  const [query, setQuery] = useState('');
  const [openNote, setOpenNote] = useState(null);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      setNotes(await window.electronAPI.getNotes({ resourceId, query: query.trim() }));
    } catch (error) {
      console.error('Error loading notes:', error);
      toast.error('Could not load notes');
    }
    setLoaded(true);
  }, [resourceId, query, toast.error]);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  useEffect(() => {
    window.electronAPI.getAllResources().then((all) =>
      setResources([...all].sort((a, b) => a.title.localeCompare(b.title))));
  }, []);

  const open = async (id) => setOpenNote(await window.electronAPI.getNote(id));

  useEffect(() => {
    if (initialNoteId) open(initialNoteId);
  }, [initialNoteId]);

  const createNote = async () => {
    try {
      const id = await window.electronAPI.createNote({ title: 'Untitled', resource_id: resourceId });
      await loadNotes();
      open(id);
    } catch (error) {
      console.error('Error creating note:', error);
      toast.error('Could not create a note');
    }
  };

  const reportImport = async ({ imported, failed }) => {
    await loadNotes();
    if (imported.length) toast.success(`Imported ${imported.length} note${imported.length > 1 ? 's' : ''}`);
    if (failed.length) toast.error(`Not imported: ${failed.join('; ')}`, 8000);
    if (imported.length === 1) open(imported[0]);
  };

  const withBusy = (task) => async () => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      console.error('Notes error:', error);
      toast.error(`Something went wrong: ${error.message}`);
    }
    setBusy(false);
  };

  const importNotes = withBusy(async () => reportImport(await window.electronAPI.importNotes(resourceId)));

  const addPhotos = withBusy(async () => {
    const id = await window.electronAPI.photosToPdf(resourceId);
    if (id) reportImport({ imported: [id], failed: [] });
  });

  const exportAll = withBusy(async () => {
    const result = await window.electronAPI.exportAllNotes(resourceId);
    if (!result.success) return;
    toast.success(`Exported ${result.count} note${result.count === 1 ? '' : 's'} to ${result.path}`, 6000);
    if (result.failed.length) toast.error(`Not exported: ${result.failed.join('; ')}`, 8000);
  });

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragging(false);
    const paths = Array.from(e.dataTransfer.files).map((f) => f.path).filter(Boolean);
    if (paths.length) withBusy(async () => reportImport(await window.electronAPI.importNotePaths(paths, resourceId)))();
  };

  const confirmDelete = async () => {
    try {
      await window.electronAPI.deleteNote(noteToDelete.id);
      if (openNote?.id === noteToDelete.id) setOpenNote(null);
      await loadNotes();
      toast.success('Note deleted');
    } catch (error) {
      console.error('Error deleting note:', error);
      toast.error('Could not delete this note');
    }
  };

  const showList = split || !openNote;

  return (
    <div
      className="relative flex flex-1 min-w-0 min-h-0 h-full bg-white dark:bg-gray-800"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
      onDropCapture={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {showList && (
        <div className={`flex flex-col min-h-0 ${split ? 'w-80 flex-shrink-0 border-r border-gray-200 dark:border-gray-700' : 'flex-1 min-w-0'}`}>
          <div className="p-3 space-y-2 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-1">
              <button onClick={createNote} className="btn-primary !px-3 !py-1.5 text-sm flex items-center gap-1 mr-auto">
                <Plus className="w-4 h-4" /> New note
              </button>
              <button onClick={importNotes} disabled={busy} title="Import Markdown, text, HTML, PDF or images" aria-label="Import notes" className="icon-button">
                <Upload className="w-4 h-4" />
              </button>
              <button onClick={addPhotos} disabled={busy} title="Turn photos of paper notes into one PDF" aria-label="Photos to PDF" className="icon-button">
                <Camera className="w-4 h-4" />
              </button>
              <button onClick={exportAll} disabled={busy || !notes.length} title="Export all of these notes" aria-label="Export all notes" className="icon-button">
                <Download className="w-4 h-4" />
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes"
                aria-label="Search notes"
                className="input !pl-8 !py-1.5 text-sm"
              />
            </div>
          </div>

          <ul className="flex-1 overflow-y-auto">
            {notes.map((note) => {
              const Icon = KIND_ICONS[note.kind] || FileText;
              return (
                <li key={note.id}>
                  <button
                    onClick={() => open(note.id)}
                    className={`w-full flex gap-3 text-left px-4 py-3 border-b border-gray-100 dark:border-gray-700/60 ${
                      openNote?.id === note.id ? 'bg-primary-50 dark:bg-primary-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">{note.title}</span>
                      {note.snippet && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{note.snippet}</span>}
                      <span className="block truncate text-xs text-gray-400 mt-0.5">
                        {formatNoteDate(note.date_modified)}
                        {!resourceId && ` · ${note.resource_title || 'Not linked'}`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {loaded && !notes.length && (
              <li className="p-6 text-sm text-center text-gray-500 dark:text-gray-400">
                {query ? 'No notes match your search.' : 'No notes yet. Write one, import one, or drop files here.'}
              </li>
            )}
          </ul>
        </div>
      )}

      {openNote ? (
        <NoteViewer
          key={openNote.id}
          note={openNote}
          resources={resources}
          onBack={split ? undefined : () => setOpenNote(null)}
          onSaved={loadNotes}
          onDelete={setNoteToDelete}
        />
      ) : split && (
        <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400">
          Select a note, or create a new one.
        </div>
      )}

      {dragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-primary-500/20 border-2 border-dashed border-primary-500 text-gray-900 dark:text-white font-medium">
          Drop files to add them as notes
        </div>
      )}

      <ConfirmDialog
        isOpen={!!noteToDelete}
        onClose={() => setNoteToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete note?"
        message={`"${noteToDelete?.title}" will be permanently deleted. This cannot be undone.`}
      />
    </div>
  );
};

export default NotesPanel;
