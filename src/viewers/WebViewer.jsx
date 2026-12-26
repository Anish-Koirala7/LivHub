import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, RotateCw, X } from 'lucide-react';
import { formatTime } from '../utils/format';
import { atTime, sameSite, youtubeId } from '../utils/viewer';

// Runs inside the page: the main video's position, ignoring adverts
const READ_VIDEO = `(() => {
  const video = [...document.querySelectorAll('video')].filter((v) => v.duration > 0)
    .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  if (!video || document.querySelector('.ad-showing')) return null;
  return { time: video.currentTime, duration: Number.isFinite(video.duration) ? video.duration : 0 };
})()`;

const seekScript = (seconds, play) => `(async () => {
  for (let i = 0; i < 40; i++) {
    const video = [...document.querySelectorAll('video')].find((v) => v.readyState > 0);
    if (video && !document.querySelector('.ad-showing')) {
      video.currentTime = ${Number(seconds) || 0};
      ${play ? 'video.play().catch(() => {});' : ''}
      return true;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
})()`;

/** A small browser for websites, using Electron's <webview>. Logins are remembered. */
const WebViewer = ({ url, resume, api, onPosition }) => {
  const webview = useRef(null);
  const ready = useRef(false);
  const wanted = useRef(null); // position to seek to once the page has loaded
  const [start] = useState(() => {
    if (resume?.unit !== 'web' || !sameSite(resume.url, url)) return url;
    if (resume.value > 5 && !youtubeId(resume.url)) wanted.current = resume.value;
    return atTime(resume.url, resume.value);
  });
  const [address, setAddress] = useState(start);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [history, setHistory] = useState({ back: false, forward: false });
  const report = useRef(onPosition);
  report.current = onPosition;

  const run = (script) => (ready.current
    ? webview.current.executeJavaScript(script, true).catch(() => null)
    : Promise.resolve(null));

  useEffect(() => {
    const view = webview.current;
    const updateAddress = () => {
      setAddress(view.getURL());
      setHistory({ back: view.canGoBack(), forward: view.canGoForward() });
    };
    const listeners = {
      'dom-ready': () => {
        ready.current = true;
        if (wanted.current) {
          run(seekScript(wanted.current, false));
          wanted.current = null;
        }
      },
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

    // Remember the page and video position. Sign-in pages on other sites are ignored.
    const poll = setInterval(async () => {
      if (!ready.current) return;
      const current = view.getURL();
      if (!sameSite(current, url)) return;
      const video = await run(READ_VIDEO);
      const finished = video && video.duration && video.time > video.duration - 5;
      const value = video && !finished ? Math.floor(video.time) : 0;
      if (value < 5 && current === url) return;
      report.current?.({ unit: 'web', url: current, value });
    }, 3000);

    return () => {
      clearInterval(poll);
      Object.entries(listeners).forEach(([name, fn]) => view.removeEventListener(name, fn));
    };
  }, []);

  const load = (target) => {
    setError(null);
    webview.current.loadURL(target).catch(() => {}); // did-fail-load reports it
  };

  if (api) {
    api.current = {
      capture: async () => {
        const video = await run(READ_VIDEO);
        if (!video) return null;
        const value = Math.floor(video.time);
        return { unit: 'time', value, label: formatTime(value), url: atTime(webview.current.getURL(), value) };
      },
      jump: async (moment) => {
        const current = webview.current.getURL();
        const samePage = !moment.url || (youtubeId(moment.url)
          ? youtubeId(moment.url) === youtubeId(current)
          : moment.url.split('#')[0] === current.split('#')[0]);
        if (samePage) { run(seekScript(moment.value, true)); return; }
        if (!youtubeId(moment.url)) wanted.current = Number(moment.value);
        load(moment.url);
      },
      startOver: () => load(url),
    };
  }

  return (
    <div className="flex flex-col h-full">
      <div className="viewer-bar">
        <button className="icon-button" title="Back" aria-label="Page back" disabled={!history.back} onClick={() => webview.current.goBack()}>
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button className="icon-button" title="Forward" aria-label="Page forward" disabled={!history.forward} onClick={() => webview.current.goForward()}>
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
        <span className="flex-1 min-w-0 truncate rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-300" title={address}>
          {address}
        </span>
      </div>
      <div className="relative flex-1 min-h-0 bg-white">
        <webview
          ref={webview}
          src={start}
          partition="persist:viewer"
          allowpopups="true"
          plugins="true"
          // Our own sizing would otherwise keep a fullscreen video inside its pane
          className={`${fullscreen ? 'fixed z-[200]' : 'absolute'} inset-0 w-full h-full`}
        />
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-50 text-gray-700 dark:bg-gray-900 dark:text-gray-300">
            <p>This page could not be opened: {error}</p>
            <button className="btn-primary" onClick={() => load(address || url)}>Try again</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default WebViewer;
