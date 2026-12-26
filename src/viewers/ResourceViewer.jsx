import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import MediaViewer from './MediaViewer';
import WebViewer from './WebViewer';
import { useApp } from '../context/AppContext';
import { useHighlights } from './highlights';
import { getViewer } from '../utils/viewer';
import { describeResume, parseResume } from '../utils/format';

const PdfViewer = lazy(() => import('./PdfViewer'));
const EpubViewer = lazy(() => import('./EpubViewer'));

const SAVE_EVERY = 10000;

const Message = ({ children, onOpenExternal }) => (
  <div className="h-full flex flex-col items-center justify-center gap-4 p-8 text-center text-gray-600 dark:text-gray-300">
    <p className="max-w-md break-words">{children}</p>
    {onOpenExternal && <button className="btn-primary" onClick={onOpenExternal}>Open in default app</button>}
  </div>
);

const TextFile = ({ url }) => {
  const [text, setText] = useState('');
  useEffect(() => {
    fetch(url).then((r) => r.text()).then(setText).catch((error) => console.error('Error reading file:', error));
  }, [url]);
  return <pre className="h-full overflow-auto whitespace-pre-wrap p-6 font-sans text-gray-900 dark:text-gray-100">{text}</pre>;
};

/**
 * Shows a saved resource inside the app and remembers where the user stopped.
 * api: ref filled by the viewer with { capture, jump, startOver }.
 */
const ResourceViewer = ({ resource, api, start, onOpenExternal, onQuote }) => {
  const { theme } = useApp();
  const viewer = getViewer(resource.source_path);
  const url = `rhfile://resource/${resource.id}`;
  const highlights = useHighlights(resource.id, ['pdf', 'epub'].includes(viewer.kind));
  const [problem, setProblem] = useState(null);
  const [resume] = useState(() => start || parseResume(resource));
  const [notice, setNotice] = useState(() => (start ? null : describeResume(resume)));

  // Save the position now and then, and when leaving
  const latest = useRef({ value: undefined, saved: JSON.stringify(parseResume(resource)) });
  const save = useCallback(() => {
    const { value, saved } = latest.current;
    const text = JSON.stringify(value);
    if (value === undefined || text === saved) return;
    latest.current.saved = text;
    window.electronAPI.setResume(resource.id, value).catch((error) => console.error('Could not save position:', error));
  }, [resource.id]);
  const onPosition = useCallback((value) => { latest.current.value = value; }, []);

  useEffect(() => {
    const timer = setInterval(save, SAVE_EVERY);
    window.addEventListener('beforeunload', save);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', save);
      save();
    };
  }, [save]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (['web', 'none', 'unsupported'].includes(viewer.kind)) return;
    // Ask for one byte to find out whether the file is still there
    fetch(url, { headers: { Range: 'bytes=0-0' } })
      .then((r) => { r.body?.cancel(); if (r.status === 404) setProblem('missing'); })
      .catch(() => {});
  }, [url, viewer.kind]);

  const onError = useCallback(() => setProblem((current) => current || 'unreadable'), []);

  if (viewer.kind === 'none') return <Message>This resource has no link or file attached.</Message>;
  if (problem === 'missing') return <Message>The file was not found. It may have been moved or deleted: {resource.source_path}</Message>;
  if (viewer.kind === 'unsupported' || problem) {
    return (
      <Message onOpenExternal={onOpenExternal}>
        {problem ? 'This file could not be shown here. It may be damaged or use a format the app cannot play.' : `.${viewer.extension} files cannot be shown inside the app yet.`}
      </Message>
    );
  }

  const shared = { resume, api, onPosition, onError };
  const content = {
    web: () => <WebViewer url={viewer.url} {...shared} />,
    pdf: () => <PdfViewer url={url} highlights={highlights} onQuote={onQuote} {...shared} />,
    epub: () => <EpubViewer url={url} dark={theme === 'dark'} highlights={highlights} onQuote={onQuote} {...shared} />,
    video: () => <MediaViewer kind="video" url={url} {...shared} />,
    audio: () => <MediaViewer kind="audio" url={url} {...shared} />,
    image: () => <div className="h-full overflow-auto p-4"><img src={url} alt={resource.title} className="mx-auto max-w-full" /></div>,
    text: () => <TextFile url={url} />,
  }[viewer.kind];

  return (
    <div className="relative h-full">
      <Suspense fallback={<Message>Opening…</Message>}>{content()}</Suspense>
      {notice && (
        <div role="status" className="absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full bg-gray-900/90 py-2 pl-4 pr-2 text-sm text-white shadow-lg animate-fade-in">
          Continuing from {notice}
          <button
            className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25"
            onClick={() => { api.current?.startOver(); setNotice(null); }}
          >
            Start over
          </button>
        </div>
      )}
    </div>
  );
};

export default ResourceViewer;
