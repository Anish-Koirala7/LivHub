import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ePub, { EpubCFI } from 'epubjs';
import { HighlightList, HighlightMenu, HighlightsButton, colorOf } from './highlights';

const flatten = (items, depth = 0) =>
  items.flatMap((item) => [{ href: item.href, label: `${'\u00a0\u00a0'.repeat(depth)}${item.label.trim()}` }, ...flatten(item.subitems || [], depth + 1)]);

/**
 * Go to a saved place. A chapter that was not on screen yet is measured before
 * its layout has settled, so the second call puts the page exactly right.
 */
const showAt = async (view, place) => {
  await view.display(place);
  if (place) await view.display(place);
};

/**
 * The first character on the page. The library reports the start of the
 * paragraph, which is on the previous page when the paragraph is split.
 */
const exactStart = (view, cfi) => {
  try {
    const range = view.getRange(cfi);
    const node = range.startContainer;
    const contents = view.getContents().find((c) => c.document === node.ownerDocument);
    if (node.nodeType !== 3 || !contents) return cfi;
    const left = view.manager.container.scrollLeft;
    const before = (offset) => {
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
      return range.getBoundingClientRect().left < left;
    };
    let low = range.startOffset;
    let high = node.length - 1;
    if (!before(low) || before(high)) return cfi;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (before(middle)) low = middle; else high = middle;
    }
    range.setStart(node, high);
    range.setEnd(node, high + 1);
    return contents.cfiFromRange(range);
  } catch {
    return cfi;
  }
};

const NONE = [];
const compareCfi = new EpubCFI();
const byCfi = (a, b) => {
  try {
    return compareCfi.compare(a.value, b.value);
  } catch {
    return 0;
  }
};

/** Where a piece of the book is on the screen. Chapters live in their own frame. */
const onScreen = (range) => {
  const frame = range.startContainer.ownerDocument.defaultView.frameElement.getBoundingClientRect();
  const box = range.getBoundingClientRect();
  return { left: frame.left + (box.left + box.right) / 2, top: frame.top + box.top, bottom: frame.top + box.bottom };
};

const EpubViewer = ({ url, resume, api, onPosition, onError, dark, highlights, onQuote }) => {
  const holder = useRef(null);
  const rendition = useRef(null);
  const location = useRef(null);
  const [chapters, setChapters] = useState([]);
  const [chapter, setChapter] = useState('');
  const [size, setSize] = useState(() => Number(localStorage.getItem('epub-size')) || 110);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(null);
  const [listOpen, setListOpen] = useState(false);
  const drawn = useRef(new Map()); // place -> colour now on the page
  const callbacks = useRef({});
  callbacks.current = { onPosition, onError, canHighlight: Boolean(highlights) };

  useEffect(() => {
    let cancelled = false;
    let book;
    let resize;
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') rendition.current?.prev();
      if (e.key === 'ArrowRight') rendition.current?.next();
    };
    (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('The file could not be read');
        const data = await response.arrayBuffer();
        if (cancelled) return;
        book = ePub(data);
        const view = book.renderTo(holder.current, { width: '100%', height: '100%', flow: 'paginated', spread: 'auto', allowScriptedContent: false });
        rendition.current = view;
        view.themes.register('light', { body: { background: '#ffffff', color: '#1b2422' } });
        view.themes.register('dark', { body: { background: '#161e1c !important', color: '#dde4e1 !important' }, 'p, span, div, h1, h2, h3, h4, li, td': { color: 'inherit !important' }, a: { color: '#72cfb8 !important' } });
        view.themes.select(dark ? 'dark' : 'light');
        view.themes.fontSize(`${size}%`);
        view.on('keyup', onKey);
        view.on('mousedown', () => setMenu(null));
        view.on('mouseup', (event, contents) => {
          if (!callbacks.current.canHighlight) return;
          // The selection is final only after this event
          setTimeout(() => {
            const selection = !cancelled && contents.window?.getSelection();
            if (!selection || selection.isCollapsed || !selection.rangeCount) return;
            const text = selection.toString().replace(/\s+/g, ' ').trim().slice(0, 5000);
            const range = selection.getRangeAt(0);
            if (!text) return;
            const place = { unit: 'cfi', value: contents.cfiFromRange(range), text, label: location.current?.label || 'In this book' };
            setMenu({ text, place, ...onScreen(range) });
          });
        });
        const { toc } = await book.loaded.navigation;
        if (cancelled) return;
        const list = flatten(toc);
        setChapters(list);
        view.on('relocated', (place) => {
          setMenu(null);
          const current = list.filter((c) => c.href.split('#')[0].endsWith(place.start.href) || place.start.href.endsWith(c.href.split('#')[0])).pop();
          const label = current?.label.trim() || '';
          location.current = { unit: 'cfi', value: exactStart(view, place.start.cfi), label };
          setChapter(current?.href || '');
          setEdges({ start: Boolean(place.atStart), end: Boolean(place.atEnd) });
          callbacks.current.onPosition?.(location.current);
        });
        const first = resume?.unit === 'cfi' ? resume.value : undefined;
        await showAt(view, first).catch(() => view.display());
        if (cancelled) return;
        setReady(true);
        // Resizing clears the page, so do it only for real changes and then draw it again
        let drawn = `${holder.current.clientWidth}x${holder.current.clientHeight}`;
        let timer;
        resize = new ResizeObserver(() => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            const { clientWidth: width, clientHeight: height } = holder.current || {};
            if (cancelled || !width || !height || drawn === `${width}x${height}`) return;
            drawn = `${width}x${height}`;
            const place = location.current?.value || first;
            view.resize(width, height);
            showAt(view, place);
          }, 150);
        });
        resize.observe(holder.current);
      } catch (error) {
        if (cancelled) return;
        console.error('Could not open book:', error);
        callbacks.current.onError?.();
      }
    })();
    return () => {
      cancelled = true;
      resize?.disconnect();
      rendition.current = null;
      drawn.current.clear();
      setReady(false);
      book?.destroy();
    };
  }, [url]);

  useEffect(() => { rendition.current?.themes.select(dark ? 'dark' : 'light'); }, [dark]);

  const items = highlights?.items || NONE;
  const current = useRef(items);
  current.current = items;

  // Draw what is new or changed, and take away what is gone
  useEffect(() => {
    const view = rendition.current;
    if (!ready || !view) return;
    const wanted = new Map(items.map((h) => [h.value, h.color]));
    for (const [place, color] of drawn.current) {
      if (wanted.get(place) === color) continue;
      view.annotations.remove(place, 'highlight');
      drawn.current.delete(place);
    }
    for (const item of items) {
      const place = item.value;
      if (drawn.current.has(place)) continue;
      drawn.current.set(place, item.color);
      const onClick = () => {
        const highlight = current.current.find((h) => h.value === place);
        const range = rendition.current?.getRange(place);
        const selection = range?.startContainer.ownerDocument.getSelection();
        if (highlight && range && (!selection || selection.isCollapsed)) setMenu({ highlight, text: highlight.text, ...onScreen(range) });
      };
      try {
        const mark = view.annotations.highlight(place, {}, onClick, 'epub-highlight', { fill: colorOf(item) });
        // If the book file was replaced, an old place may not exist. Skip it instead of breaking the chapter.
        const attach = mark.attach.bind(mark);
        mark.attach = (...args) => {
          try {
            return attach(...args);
          } catch {
            return undefined;
          }
        };
      } catch (error) {
        console.warn('A highlight could not be shown:', error.message);
        view.annotations.remove(place, 'highlight');
      }
    }
  }, [items, ready]);

  const closeMenu = useCallback((done) => {
    setMenu(null);
    if (done === true) rendition.current?.getContents().forEach((c) => c.window.getSelection()?.removeAllRanges());
  }, []);

  const jump = (moment) => rendition.current && showAt(rendition.current, moment.value).catch(() => {});

  if (api) {
    api.current = {
      capture: async () => location.current && { ...location.current, label: location.current.label || 'this page' },
      jump,
      startOver: () => rendition.current?.display(),
    };
  }

  const resizeText = (change) => {
    const next = Math.min(200, Math.max(70, size + change));
    setSize(next);
    localStorage.setItem('epub-size', String(next));
    rendition.current?.themes.fontSize(`${next}%`);
  };

  return (
    <div
      className="flex flex-col h-full bg-white dark:bg-gray-900"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.target.tagName === 'SELECT') return;
        if (e.key === 'ArrowLeft') rendition.current?.prev();
        if (e.key === 'ArrowRight') rendition.current?.next();
      }}
    >
      <div className="viewer-bar">
        <button className="icon-button" aria-label="Previous page" title="Previous page (←)" disabled={edges.start} onClick={() => rendition.current?.prev()}><ChevronLeft className="w-4 h-4" /></button>
        <button className="icon-button" aria-label="Next page" title="Next page (→)" disabled={edges.end} onClick={() => rendition.current?.next()}><ChevronRight className="w-4 h-4" /></button>
        <select
          aria-label="Chapter"
          value={chapter}
          onChange={(e) => rendition.current?.display(e.target.value)}
          className="min-w-0 flex-1 truncate rounded bg-transparent dark:bg-gray-800 px-2 py-1 text-sm"
        >
          {!chapter && <option value="">Contents</option>}
          {chapters.map((c, i) => <option key={`${c.href}-${i}`} value={c.href}>{c.label}</option>)}
        </select>
        <button className="icon-button text-xs font-semibold" aria-label="Smaller text" title="Smaller text" onClick={() => resizeText(-10)}>A−</button>
        <button className="icon-button text-base font-semibold" aria-label="Larger text" title="Larger text" onClick={() => resizeText(10)}>A+</button>
        {highlights && <HighlightsButton count={items.length} open={listOpen} onClick={() => setListOpen(!listOpen)} />}
      </div>
      <div className="relative flex-1 min-h-0 px-2 py-4">
        <div ref={holder} className="h-full w-full" />
        {highlights && listOpen && <HighlightList highlights={highlights} sort={byCfi} onOpen={jump} onQuote={onQuote} onClose={() => setListOpen(false)} />}
      </div>
      {menu && <HighlightMenu target={menu} highlights={highlights} onQuote={onQuote} onClose={closeMenu} />}
    </div>
  );
};

export default EpubViewer;
