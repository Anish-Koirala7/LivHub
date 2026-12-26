import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, ListVideo } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { plural } from '../utils/format';

const Playlist = ({ onClose }) => {
  const { refresh } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const result = await window.electronAPI.importPlaylist(url.trim());
    setBusy(false);
    if (!result.success) { setError(result.error); return; }
    refresh();
    toast.success(`${result.title}: ${plural(result.added, 'video')} added${result.complete ? '' : '. YouTube did not send the whole list, so some may be missing'}`, 7000);
    onClose();
    navigate(`/collection/${result.collectionId}`);
  };

  return (
    <form onSubmit={start} className="space-y-4">
      <p className="hint">Each video is saved to your library, and the playlist becomes a collection in the same order. Import it again later to pick up new videos.</p>
      <div>
        <label className="label" htmlFor="playlist-url">Playlist link</label>
        <input id="playlist-url" autoFocus className="input" placeholder="https://www.youtube.com/playlist?list=…" value={url} onChange={(e) => setUrl(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <button className="btn-primary" disabled={busy || !url.trim()}>{busy ? 'Reading the playlist…' : 'Import playlist'}</button>
    </form>
  );
};

const Bookmarks = ({ onClose }) => {
  const { refresh } = useApp();
  const toast = useToast();
  const [bookmarks, setBookmarks] = useState(null);
  const [off, setOff] = useState(new Set());
  const [busy, setBusy] = useState(false);

  const folders = useMemo(() => {
    const counts = new Map();
    (bookmarks || []).forEach((b) => counts.set(b.folder, (counts.get(b.folder) || 0) + 1));
    return [...counts];
  }, [bookmarks]);
  const chosen = (bookmarks || []).filter((b) => !off.has(b.folder));

  if (!bookmarks) {
    return (
      <div className="space-y-4">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>In Chrome, Edge or Brave, open the bookmark manager with <b>Ctrl+Shift+O</b>. In Firefox, choose <b>Manage bookmarks</b>.</li>
          <li>Choose <b>Export bookmarks</b> from its menu. This saves an HTML file.</li>
          <li>Choose that file here.</li>
        </ol>
        <button className="btn-primary" onClick={async () => {
          const found = await window.electronAPI.readBookmarks();
          if (!found) return;
          if (found.length) setBookmarks(found);
          else toast.error('No bookmarks were found in that file');
        }}
        >
          Choose file
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="hint">Choose the folders to bring in. Links you already have are skipped.</p>
      <ul className="max-h-72 overflow-y-auto rounded-lg border border-gray-200 p-1 dark:border-gray-700">
        {folders.map(([folder, count]) => (
          <li key={folder}>
            <label className="menu-item cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary-600"
                checked={!off.has(folder)}
                onChange={() => setOff((current) => { const next = new Set(current); if (!next.delete(folder)) next.add(folder); return next; })}
              />
              <span className="min-w-0 flex-1 truncate">{folder || 'Not in a folder'}</span>
              <span className="tabular-nums text-gray-500 dark:text-gray-400">{count}</span>
            </label>
          </li>
        ))}
      </ul>
      <button
        className="btn-primary"
        disabled={busy || !chosen.length}
        onClick={async () => {
          setBusy(true);
          try {
            const { added, skipped } = await window.electronAPI.importBookmarks(chosen);
            refresh();
            toast.success(`${plural(added, 'bookmark')} added${skipped ? `, ${skipped} already in your library` : ''}`, 6000);
            onClose();
          } catch (error) {
            console.error('Bookmark import failed:', error);
            toast.error('The bookmarks could not be imported');
            setBusy(false);
          }
        }}
      >
        Import {plural(chosen.length, 'bookmark')}
      </button>
    </div>
  );
};

const ImportDialog = ({ kind: initial, onClose }) => {
  const [kind, setKind] = useState(initial || 'playlist');
  const tab = (id, label, Icon) => (
    <button type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={`chip ${kind === id ? 'chip-active' : ''}`}><Icon className="h-4 w-4" />{label}</button>
  );
  return (
    <Modal title="Import" onClose={onClose}>
      <div className="mb-4 flex gap-1.5">
        {tab('playlist', 'YouTube playlist', ListVideo)}
        {tab('bookmarks', 'Browser bookmarks', Bookmark)}
      </div>
      {kind === 'playlist' ? <Playlist onClose={onClose} /> : <Bookmarks onClose={onClose} />}
    </Modal>
  );
};

export default ImportDialog;
