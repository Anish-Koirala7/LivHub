import React, { useEffect, useState } from 'react';
import { Bookmark, Download, FolderOpen, ListVideo, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { Page } from '../components/Page';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { plural } from '../utils/format';

const FILE_TYPES = ['.pdf', '.epub', '.mp4', '.mkv', '.avi', '.mov'];

const Section = ({ title, hint, children }) => (
  <section className="grid gap-x-10 gap-y-4 border-t border-gray-200 py-8 first:border-0 first:pt-0 dark:border-gray-700 md:grid-cols-[220px_1fr]">
    <div><h2 className="section-title">{title}</h2>{hint && <p className="hint mt-1">{hint}</p>}</div>
    <div className="min-w-0 space-y-4">{children}</div>
  </section>
);

const Backups = () => {
  const toast = useToast();
  const { refresh, confirm } = useApp();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => window.electronAPI.getBackupStatus().then(setStatus);
  useEffect(() => { load(); }, []);

  const run = (task, failure) => async () => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      console.error(failure, error);
      toast.error(`${failure}: ${error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`, 8000);
    }
    setBusy(false);
  };

  if (!status) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" disabled={busy} onClick={run(async () => {
          const result = await window.electronAPI.exportData();
          if (result.success) toast.success(`Backup saved to ${result.path}`, 7000);
        }, 'The backup was not saved')}
        >
          <Download className="h-4 w-4" />Save a backup
        </button>
        <button className="btn-secondary" disabled={busy} onClick={run(async () => {
          if (!(await confirm({ title: 'Restore a backup?', message: 'Everything in the backup is added to your library. What you already have is kept, and nothing is duplicated.', action: 'Choose backup', safe: true }))) return;
          const result = await window.electronAPI.importData();
          if (!result.success) return;
          refresh();
          toast.success(`Restored ${plural(result.resources, 'resource')} and ${plural(result.notes, 'note')}`, 7000);
        }, 'The backup could not be restored')}
        >
          <Upload className="h-4 w-4" />Restore a backup
        </button>
      </div>
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="s-backup" className="font-medium">Automatic backups</label>
          <select id="s-backup" className="input !w-40" value={status.frequency} onChange={async (e) => { await window.electronAPI.setBackupFrequency(e.target.value); load(); }}>
            <option value="daily">Every day</option><option value="weekly">Every week</option><option value="off">Off</option>
          </select>
        </div>
        <p className="hint">
          {status.last ? `Last backup ${new Date(status.last).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. ` : 'No automatic backup yet. '}
          The newest {status.keep} are kept in this folder:
        </p>
        <p className="truncate text-sm" title={status.folder}>{status.folder}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={async () => setStatus(await window.electronAPI.chooseBackupFolder())}>Change folder</button>
          <button className="btn-secondary" onClick={() => window.electronAPI.openBackupFolder()}><FolderOpen className="h-4 w-4" />Open folder</button>
          <button className="btn-secondary" disabled={busy} onClick={run(async () => { await window.electronAPI.backupNow(); await load(); toast.success('Backup saved'); }, 'The backup was not saved')}>Back up now</button>
        </div>
      </div>
    </>
  );
};

const NewFiles = () => {
  const [enabled, setEnabled] = useState(null);
  const [types, setTypes] = useState([]);
  useEffect(() => {
    window.electronAPI.getSetting('file_watching_enabled').then((v) => setEnabled(v !== 'false'));
    window.electronAPI.getSetting('auto_import_types').then((v) => setTypes(v ? JSON.parse(v) : FILE_TYPES));
  }, []);
  if (enabled === null) return null;
  return (
    <>
      <label className="flex cursor-pointer items-center gap-3 font-medium">
        <input
          type="checkbox"
          className="h-5 w-5 accent-primary-600"
          checked={enabled}
          onChange={async () => {
            const next = !enabled;
            setEnabled(next);
            await window.electronAPI.setSetting('file_watching_enabled', String(next));
            if (next) window.electronAPI.startFileWatcher(); else window.electronAPI.stopFileWatcher();
          }}
        />
        Offer to add new downloads
      </label>
      {enabled && (
        <div className="flex flex-wrap gap-2">
          {FILE_TYPES.map((type) => (
            <button
              key={type}
              aria-pressed={types.includes(type)}
              className={`chip border border-gray-300 dark:border-gray-600 ${types.includes(type) ? 'chip-active' : ''}`}
              onClick={() => {
                const next = types.includes(type) ? types.filter((t) => t !== type) : [...types, type];
                setTypes(next);
                window.electronAPI.setAutoImportTypes(next);
              }}
            >
              {type.slice(1).toUpperCase()}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

const SettingsView = () => {
  const { theme, toggleTheme, openImport, confirm, refresh } = useApp();
  const toast = useToast();
  const [version, setVersion] = useState('');
  const [phrase, setPhrase] = useState('');
  useEffect(() => { window.electronAPI.getAppVersion().then(setVersion); }, []);

  const clearAll = async () => {
    if (!(await confirm({ title: 'Delete everything?', message: 'All resources, notes, collections and goals will be deleted. A backup is saved first.', action: 'Delete everything' }))) return;
    try {
      const file = await window.electronAPI.clearAllData();
      setPhrase('');
      refresh();
      toast.success(`Everything was deleted. A backup was saved to ${file}`, 15000);
    } catch (error) {
      console.error('Clearing failed:', error);
      toast.error('Nothing was deleted, because the backup could not be saved');
    }
  };

  return (
    <Page title="Settings" width="max-w-4xl">
      <Section title="Appearance">
        <div className="flex gap-2">
          {[['light', 'Light', Sun], ['dark', 'Dark', Moon]].map(([id, label, Icon]) => (
            <button key={id} aria-pressed={theme === id} onClick={() => theme !== id && toggleTheme()} className={`chip border border-gray-300 !px-4 !py-2 dark:border-gray-600 ${theme === id ? 'chip-active' : ''}`}><Icon className="h-4 w-4" />{label}</button>
          ))}
        </div>
      </Section>
      <Section title="Import" hint="Bring in what you have saved elsewhere.">
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => openImport('playlist')}><ListVideo className="h-4 w-4" />YouTube playlist</button>
          <button className="btn-secondary" onClick={() => openImport('bookmarks')}><Bookmark className="h-4 w-4" />Browser bookmarks</button>
        </div>
        <p className="hint">Notes from Notion, Word and other apps are imported from the Notes page.</p>
      </Section>
      <Section title="Backups" hint="Includes resources, notes and their files, collections, goals and pictures."><Backups /></Section>
      <Section title="New files" hint="When a file appears in your Downloads folder, ResourceHub can offer to add it."><NewFiles /></Section>
      <Section title="Delete everything" hint="Empties the whole library.">
        <div>
          <label className="label" htmlFor="s-clear">Type DELETE to continue</label>
          <div className="flex gap-2">
            <input id="s-clear" className="input !w-48" value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" />
            <button className="btn-danger" disabled={phrase !== 'DELETE'} onClick={clearAll}><Trash2 className="h-4 w-4" />Delete everything</button>
          </div>
        </div>
      </Section>
      <p className="hint border-t border-gray-200 pt-6 dark:border-gray-700">ResourceHub {version}. Everything is stored on this computer.</p>
    </Page>
  );
};

export default SettingsView;
