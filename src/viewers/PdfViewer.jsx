import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus, Search, X } from 'lucide-react';
import { openPdf } from '../utils/pdf'; // must come first: pdf_viewer needs pdf.js to be loaded
import { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs';
import 'pdfjs-dist/web/pdf_viewer.css';
import { HighlightList, HighlightMenu, HighlightsButton } from './highlights';
import { byPagePosition, drawHighlights, highlightAt, readPdfSelection } from './pdfHighlights';

const NONE = [];

/**
 * api: ref filled with { capture, jump, startOver }. onPosition: called as the page changes.
 * highlights: from useHighlights, or nothing to turn highlighting off. onQuote: send highlights to a note.
 */
const PdfViewer = ({ url, resume, api, onPosition, onError, highlights, onQuote }) => {
  const container = useRef(null);
  const viewer = useRef(null);
  const bus = useRef(null);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [total, setTotal] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState(null);
  const [menu, setMenu] = useState(null);
  const [listOpen, setListOpen] = useState(false);
  const marks = useRef({ items: NONE, flash: null });
  const wanted = useRef(resume?.highlight ? resume : null); // highlight to go to once it can be found
  const flashing = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onPosition, onError };

  useEffect(() => {
    let cancelled = false;
    let task;
    const eventBus = new EventBus();
    const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 });
    const findController = new PDFFindController({ eventBus, linkService });
    const pdfViewer = new PDFViewer({ container: container.current, eventBus, linkService, findController });
    linkService.setViewer(pdfViewer);
    viewer.current = pdfViewer;
    bus.current = eventBus;

    eventBus.on('pagesinit', () => {
      pdfViewer.currentScaleValue = 'page-width';
      if (resume?.unit === 'page') pdfViewer.currentPageNumber = Math.min(resume.value, pdfViewer.pagesCount);
      setTotal(pdfViewer.pagesCount); // only now can highlights be drawn and found
    });
    eventBus.on('pagechanging', ({ pageNumber }) => {
      setPage(pageNumber);
      setPageInput(String(pageNumber));
      callbacks.current.onPosition?.({ unit: 'page', value: pageNumber, total: pdfViewer.pagesCount });
    });
    eventBus.on('pagerendered', ({ source }) => source.div && drawHighlights(source, marks.current.items, marks.current.flash));
    eventBus.on('updatefindmatchescount', ({ matchesCount }) => setMatches(matchesCount));
    eventBus.on('updatefindcontrolstate', ({ matchesCount }) => setMatches(matchesCount));

    (async () => {
      try {
        task = await openPdf(url);
        const pdf = await task.promise;
        if (cancelled) return;
        pdfViewer.setDocument(pdf);
        linkService.setDocument(pdf);
      } catch (error) {
        if (cancelled) return;
        console.error('Could not open PDF:', error);
        callbacks.current.onError?.();
      }
    })();

    const resize = new ResizeObserver(() => {
      if (container.current?.clientWidth && ['page-width', 'auto'].includes(pdfViewer.currentScaleValue)) {
        pdfViewer.currentScaleValue = pdfViewer.currentScaleValue; // fit again
      }
    });
    resize.observe(container.current);

    return () => {
      cancelled = true;
      resize.disconnect();
      pdfViewer.setDocument(null);
      linkService.setDocument(null);
      task?.destroy();
    };
  }, [url]);

  const goTo = (number) => {
    if (viewer.current?.pagesCount) viewer.current.currentPageNumber = Math.min(Math.max(1, number), viewer.current.pagesCount);
  };

  const items = highlights?.items || NONE;
  const redraw = (flash) => {
    marks.current = { items, flash };
    for (let i = 0; i < (viewer.current?.pagesCount || 0); i++) drawHighlights(viewer.current.getPageView(i), items, flash);
  };

  const goToHighlight = (uid) => {
    const rect = items.find((h) => h.uid === uid)?.rects[0];
    const view = rect && viewer.current?.pagesCount && viewer.current.getPageView(rect.page - 1);
    if (!view) return false;
    const box = container.current;
    // Keep it a little below the top edge
    box.scrollTop += view.div.getBoundingClientRect().top - box.getBoundingClientRect().top + rect.y * view.div.clientHeight - box.clientHeight / 4;
    redraw(uid);
    clearTimeout(flashing.current);
    flashing.current = setTimeout(() => { marks.current.flash = null; }, 2000); // drawing again must not repeat it
    return true;
  };

  useEffect(() => {
    redraw(null);
    if (wanted.current && goToHighlight(wanted.current.highlight)) wanted.current = null;
  }, [items, total]);

  const closeMenu = useCallback((done) => {
    setMenu(null);
    if (done === true) window.getSelection().removeAllRanges();
  }, []);

  // The button may be released outside the page, so listen on the whole window
  useEffect(() => {
    if (!highlights) return undefined;
    const onRelease = (e) => {
      if (e.button !== 0 || e.target.closest?.('[role=toolbar]')) return;
      // The selection is final only after this event
      setTimeout(() => {
        const found = container.current && viewer.current && readPdfSelection(viewer.current, container.current);
        if (found) setMenu(found);
      });
    };
    const box = container.current;
    const onScroll = () => setMenu(null);
    document.addEventListener('pointerup', onRelease);
    box.addEventListener('scroll', onScroll);
    return () => {
      document.removeEventListener('pointerup', onRelease);
      box.removeEventListener('scroll', onScroll);
    };
  }, [Boolean(highlights)]);

  const jump = (moment) => {
    if (moment.highlight && goToHighlight(moment.highlight)) return;
    goTo(Number(moment.value));
  };

  if (api) {
    api.current = {
      capture: async () => ({ unit: 'page', value: page, label: `p. ${page}` }),
      jump,
      startOver: () => goTo(1),
    };
  }

  const find = (text, type = '', previous = false) => bus.current.dispatch('find', {
    type, query: text, highlightAll: true, caseSensitive: false, entireWord: false, findPrevious: previous,
  });
  const closeFind = () => { setFindOpen(false); setQuery(''); setMatches(null); find(''); };

  return (
    <div
      className="flex flex-col h-full bg-gray-200 dark:bg-gray-950"
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === 'f') { e.preventDefault(); e.stopPropagation(); setFindOpen(true); }
      }}
    >
      <div className="viewer-bar">
        <button className="icon-button" aria-label="Previous page" title="Previous page" disabled={page <= 1} onClick={() => goTo(page - 1)}><ChevronUp className="w-4 h-4" /></button>
        <button className="icon-button" aria-label="Next page" title="Next page" disabled={page >= total} onClick={() => goTo(page + 1)}><ChevronDown className="w-4 h-4" /></button>
        <form onSubmit={(e) => { e.preventDefault(); goTo(Number(pageInput) || page); }} className="flex items-center gap-1.5 text-sm">
          <input
            aria-label="Page number"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
            onBlur={() => setPageInput(String(page))}
            className="w-12 rounded border border-gray-300 dark:border-gray-600 bg-transparent px-1.5 py-0.5 text-center tabular-nums"
          />
          <span className="text-gray-500 dark:text-gray-400 tabular-nums">of {total || '–'}</span>
        </form>
        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-700" />
        <button className="icon-button" aria-label="Zoom out" title="Zoom out" onClick={() => viewer.current.decreaseScale()}><Minus className="w-4 h-4" /></button>
        <button className="icon-button" aria-label="Zoom in" title="Zoom in" onClick={() => viewer.current.increaseScale()}><Plus className="w-4 h-4" /></button>
        <button className="rounded px-2 py-1 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700" onClick={() => { viewer.current.currentScaleValue = 'page-width'; }}>Fit width</button>
        <div className="ml-auto flex items-center gap-1">
          {highlights && !findOpen && <HighlightsButton count={items.length} open={listOpen} onClick={() => setListOpen(!listOpen)} />}
          {findOpen ? (
            <>
              <input
                autoFocus
                aria-label="Find in this PDF"
                placeholder="Find in this PDF"
                value={query}
                onChange={(e) => { setQuery(e.target.value); find(e.target.value); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') find(query, 'again', e.shiftKey);
                  if (e.key === 'Escape') { e.stopPropagation(); closeFind(); }
                }}
                className="w-44 rounded border border-gray-300 dark:border-gray-600 bg-transparent px-2 py-1 text-sm"
              />
              {query && matches && (
                <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{matches.total ? `${matches.current || 1}/${matches.total}` : 'No matches'}</span>
              )}
              <button className="icon-button" aria-label="Close find" onClick={closeFind}><X className="w-4 h-4" /></button>
            </>
          ) : (
            <button className="icon-button" aria-label="Find in this PDF" title="Find (Ctrl+F)" onClick={() => setFindOpen(true)}><Search className="w-4 h-4" /></button>
          )}
        </div>
      </div>
      <div className="relative flex-1 min-h-0">
        {/* pdf.js needs an absolutely positioned scroll container */}
        <div
          ref={container}
          tabIndex={0}
          onClick={(e) => {
            if (!highlights || !window.getSelection().isCollapsed || e.target.closest('a')) return;
            const found = highlightAt(e, items);
            if (found) setMenu(found);
          }}
          className="absolute inset-0 overflow-auto focus:outline-none"
        >
          <div className="pdfViewer" />
        </div>
        {highlights && listOpen && <HighlightList highlights={highlights} sort={byPagePosition} onOpen={jump} onQuote={onQuote} onClose={() => setListOpen(false)} />}
      </div>
      {menu && <HighlightMenu target={menu} highlights={highlights} onQuote={onQuote} onClose={closeMenu} />}
    </div>
  );
};

export default PdfViewer;
