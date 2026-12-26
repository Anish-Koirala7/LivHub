import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/Modal';
import ResourceForm from '../components/ResourceForm';
import SearchPalette from '../components/SearchPalette';
import ImportDialog from '../components/ImportDialog';
import Shortcuts from '../components/Shortcuts';
import { useToast } from './ToastContext';
import { indexNotes } from '../utils/indexer';
import { categoryForFile } from '../utils/viewer';

const AppContext = createContext();
export const useApp = () => useContext(AppContext);

/** Things every page shares: theme, dialogs, search, and "something changed". */
export const AppProvider = ({ children }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState(null); // { type, ...props }
  const [question, setQuestion] = useState(null);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const close = useCallback(() => setDialog(null), []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme); // applied before the first paint next time
  }, [theme]);

  useEffect(() => {
    window.electronAPI.getSetting('theme').then((saved) => saved && setTheme(saved));
    const timer = setTimeout(() => indexNotes(refresh).catch((error) => console.error('Reading notes failed:', error)), 4000);
    return () => clearTimeout(timer);
  }, [refresh]);

  const toggleTheme = useCallback(() => setTheme((current) => {
    const next = current === 'light' ? 'dark' : 'light';
    window.electronAPI.setSetting('theme', next);
    return next;
  }), []);

  /** Ask a question. Resolves to true or false. */
  const confirm = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), []);
  const answer = (value) => { question.resolve(value); setQuestion(null); };

  const deleteResource = useCallback(async (resource) => {
    const sure = await confirm({
      title: 'Delete this resource?',
      message: `"${resource.title}" will be removed from your library, with its highlights. Its notes stay in your notes vault, and files on your computer are not touched.`,
      action: 'Delete',
    });
    if (!sure) return false;
    await window.electronAPI.deleteResource(resource.id);
    toast.success('Resource deleted');
    refresh();
    return true;
  }, [confirm, refresh, toast]);

  useEffect(() => {
    const stopFiles = window.electronAPI.onFileDetected((file) => {
      toast.info(`New file: ${file.fileName}`, 20000, {
        label: 'Add to library',
        onClick: async () => {
          await window.electronAPI.createResource({
            title: file.fileName.replace(/\.[^.]+$/, ''), type: 'file', source_type: 'file',
            source_path: file.filePath, category: categoryForFile(file.filePath), tags: [],
          });
          refresh();
          toast.success('Added to your library');
        },
      });
    });
    const stopChanges = window.electronAPI.onLibraryChanged(() => {
      refresh();
      toast.success('Saved from your browser');
    });
    return () => { stopFiles(); stopChanges(); };
  }, [refresh, toast]);

  const value = useMemo(() => ({
    theme, toggleTheme, version, refresh, confirm, deleteResource,
    openForm: (resource) => setDialog({ type: 'form', resource }),
    openSearch: () => setDialog({ type: 'search' }),
    openImport: (kind) => setDialog({ type: 'import', kind }),
    openShortcuts: () => setDialog({ type: 'shortcuts' }),
  }), [theme, toggleTheme, version, refresh, confirm, deleteResource]);

  const actions = useRef();
  actions.current = { value, dialog, question };
  useEffect(() => {
    const onKeyDown = (e) => {
      const { value: app, dialog: current, question: asking } = actions.current;
      if (current || asking) return;
      const active = document.activeElement;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName) || active?.isContentEditable;
      const key = e.key.toLowerCase();
      const run = (action) => { e.preventDefault(); action(); };
      if (e.ctrlKey && !e.shiftKey && key === 'k') run(app.openSearch);
      else if (e.ctrlKey && !e.shiftKey && key === 'f') {
        const search = document.getElementById('library-search');
        run(() => (search ? search.focus() : app.openSearch()));
      } else if (e.ctrlKey && key === ',') run(() => navigate('/settings'));
      else if (e.ctrlKey && e.shiftKey && key === 'n') run(() => navigate('/notes'));
      else if (e.ctrlKey && e.shiftKey && key === 'l') run(() => navigate('/'));
      else if (typing) return;
      else if (e.ctrlKey && !e.shiftKey && key === 'n') run(() => app.openForm());
      else if (e.ctrlKey && !e.shiftKey && key === 'd') run(() => navigate('/dashboard'));
      else if (e.ctrlKey && e.shiftKey && key === 'c') run(() => navigate('/collections'));
      else if (key === '/') run(app.openSearch);
      else if (key === '?') run(app.openShortcuts);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return (
    <AppContext.Provider value={value}>
      {children}
      {dialog?.type === 'form' && <ResourceForm resource={dialog.resource} onClose={close} />}
      {dialog?.type === 'search' && <SearchPalette onClose={close} />}
      {dialog?.type === 'import' && <ImportDialog kind={dialog.kind} onClose={close} />}
      {dialog?.type === 'shortcuts' && <Shortcuts onClose={close} />}
      {question && (
        <Modal
          title={question.title}
          size="max-w-md"
          onClose={() => answer(false)}
          footer={(
            <>
              <button className="btn-secondary" autoFocus onClick={() => answer(false)}>Cancel</button>
              <button className={question.safe ? 'btn-primary' : 'btn-danger'} onClick={() => answer(true)}>{question.action || 'Continue'}</button>
            </>
          )}
        >
          <p className="text-gray-600 dark:text-gray-300">{question.message}</p>
        </Modal>
      )}
    </AppContext.Provider>
  );
};
