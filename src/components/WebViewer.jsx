import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, RotateCw, X } from 'lucide-react';

/** A small browser for websites, using Electron's <webview>. Logins are remembered. */
const WebViewer = ({ url }) => {
  const webview = useRef(null);
  const [address, setAddress] = useState(url);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [history, setHistory] = useState({ back: false, forward: false });

  useEffect(() => {
    const view = webview.current;
    const updateAddress = () => {
      setAddress(view.getURL());
      setHistory({ back: view.canGoBack(), forward: view.canGoForward() });
    };
    const listeners = {
      'did-start-loading': () => setLoading(true),
      'did-stop-loading': () => setLoading(false),
      'did-navigate': () => { setError(null); updateAddress(); },
      'did-navigate-in-page': (e) => e.isMainFrame && updateAddress(),
      'did-fail-load': (e) => {
        // -3 is a navigation the page itself cancelled
        if (e.isMainFrame && e.errorCode !== -3) setError(e.errorDescription || 'The page could not be loaded');
      },
      'enter-html-full-screen': () => setFullscreen(true),
      'leave-html-full-screen': () => setFullscreen(false),
      'render-process-gone': () => setError('The page crashed'),
    };
    Object.entries(listeners).forEach(([name, fn]) => view.addEventListener(name, fn));
    return () => Object.entries(listeners).forEach(([name, fn]) => view.removeEventListener(name, fn));
  }, []);

  const load = (target) => {
    setError(null);
    webview.current.loadURL(target).catch(() => {}); // did-fail-load reports it
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-1 px-2 py-1 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <button className="icon-button" title="Back" aria-label="Back" disabled={!history.back} onClick={() => webview.current.goBack()}>
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button className="icon-button" title="Forward" aria-label="Forward" disabled={!history.forward} onClick={() => webview.current.goForward()}>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          className="icon-button"
          title={loading ? 'Stop' : 'Reload'}
          aria-label={loading ? 'Stop' : 'Reload'}
          onClick={() => (loading ? webview.current.stop() : webview.current.reload())}
        >
          {loading ? <X className="w-4 h-4" /> : <RotateCw className="w-4 h-4" />}
        </button>
        <button className="icon-button" title="Back to the saved link" aria-label="Back to the saved link" onClick={() => load(url)}>
          <Home className="w-4 h-4" />
        </button>
        <span className="flex-1 min-w-0 truncate px-3 py-1 text-xs rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300" title={address}>
          {address}
        </span>
      </div>
      <div className="relative flex-1 min-h-0 bg-white">
        <webview
          ref={webview}
          src={url}
          partition="persist:viewer"
          allowpopups="true"
          plugins="true"
          // Our own sizing would otherwise keep a fullscreen video inside its pane
          className={`${fullscreen ? 'fixed z-[200]' : 'absolute'} inset-0 w-full h-full`}
        />
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300">
            <p>This page could not be opened: {error}</p>
            <button className="btn-primary" onClick={() => load(address || url)}>Try again</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default WebViewer;
