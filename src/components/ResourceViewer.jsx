import React, { useEffect, useState } from 'react';
import WebViewer from './WebViewer';
import { getViewer } from '../utils/viewer';

const Message = ({ children, onOpenExternal }) => (
  <div className="h-full flex flex-col items-center justify-center gap-4 p-8 text-center text-gray-600 dark:text-gray-300">
    <p className="max-w-md">{children}</p>
    {onOpenExternal && (
      <button className="btn-primary" onClick={onOpenExternal}>Open in default app</button>
    )}
  </div>
);

const TextFile = ({ url }) => {
  const [text, setText] = useState('');
  useEffect(() => {
    fetch(url).then((r) => r.text()).then(setText).catch((error) => console.error('Error reading file:', error));
  }, [url]);
  return <pre className="h-full overflow-auto p-6 whitespace-pre-wrap text-sm text-gray-900 dark:text-gray-100">{text}</pre>;
};

/** Shows a saved resource inside the app. */
const ResourceViewer = ({ resource, onOpenExternal }) => {
  const viewer = getViewer(resource.source_path);
  const [problem, setProblem] = useState(null);
  const url = `rhfile://resource/${resource.id}`;

  useEffect(() => {
    if (['web', 'none', 'unsupported'].includes(viewer.kind)) return;
    // Ask for one byte to find out whether the file is still there
    fetch(url, { headers: { Range: 'bytes=0-0' } })
      .then((r) => r.body?.cancel().then(() => r.status) ?? r.status)
      .then((status) => status === 404 && setProblem('missing'))
      .catch(() => {});
  }, [url, viewer.kind]);

  if (viewer.kind === 'web') return <WebViewer url={viewer.url} />;
  if (viewer.kind === 'none') return <Message>This resource has no link or file attached.</Message>;
  if (problem === 'missing') {
    return <Message>The file was not found. It may have been moved or deleted: {resource.source_path}</Message>;
  }
  if (viewer.kind === 'unsupported' || problem === 'playback') {
    return (
      <Message onOpenExternal={onOpenExternal}>
        {problem ? 'This file uses a format the built-in player cannot play.' : `.${viewer.extension} files cannot be shown inside the app yet.`}
      </Message>
    );
  }

  const onError = () => setProblem((current) => current || 'playback');
  switch (viewer.kind) {
    case 'pdf':
      return <iframe src={url} title={resource.title} className="w-full h-full border-0" />;
    case 'video':
      return <video src={url} controls onError={onError} className="w-full h-full bg-black" />;
    case 'audio':
      return <div className="h-full flex items-center justify-center p-8"><audio src={url} controls onError={onError} className="w-full max-w-xl" /></div>;
    case 'image':
      return <div className="h-full overflow-auto p-4"><img src={url} alt={resource.title} className="max-w-full mx-auto" /></div>;
    default:
      return <TextFile url={url} />;
  }
};

export default ResourceViewer;
