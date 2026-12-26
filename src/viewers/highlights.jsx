import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Highlighter, StickyNote, Trash2, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export const COLORS = { yellow: '#ffdf5d', green: '#93e0a0', blue: '#9bcbff', pink: '#ffabc4' };
export const colorOf = (highlight) => COLORS[highlight.color] || COLORS.yellow;

/** The saved highlights of one resource, and the actions on them. */
export const useHighlights = (resourceId, enabled) => {
  const toast = useToast();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!enabled) return undefined;
    let stale = false;
    window.electronAPI.getHighlights(resourceId)
      .then((found) => { if (!stale) setItems(found); })
      .catch((error) => console.error('Error loading highlights:', error));
    return () => { stale = true; };
  }, [resourceId, enabled]);

  return useMemo(() => {
    if (!enabled) return null;
    const attempt = async (task) => {
      try {
        return await task();
      } catch (error) {
        console.error('Highlight error:', error);
        toast.error('The highlight could not be saved');
        return null;
      }
    };
    const setColor = (highlight, color) => attempt(async () => {
      await window.electronAPI.setHighlightColor(highlight.uid, color);
      setItems((all) => all.map((h) => (h.uid === highlight.uid ? { ...h, color } : h)));
      return { ...highlight, color };
    });
    return {
      items,
      setColor,
      add: (place, color) => {
        // Marking exactly the same text again only changes its colour
        const same = items.find((h) => h.value === String(place.value) && h.text === place.text
          && JSON.stringify(h.rects) === JSON.stringify(place.rects || []));
        if (same) return setColor(same, color);
        return attempt(async () => {
          const added = await window.electronAPI.addHighlight({ ...place, color, resource_id: resourceId });
          setItems((all) => [...all, added]);
          return added;
        });
      },
      remove: (highlight) => attempt(async () => {
        await window.electronAPI.deleteHighlight(highlight.uid);
        setItems((all) => all.filter((h) => h.uid !== highlight.uid));
      }),
    };
  }, [items, enabled, resourceId, toast]);
};

/**
 * The small bar next to selected text or a clicked highlight.
 * target: { text, left, top, bottom, place } for a selection, plus { highlight } for a saved one.
 */
export const HighlightMenu = ({ target, highlights, onQuote, onClose }) => {
  const box = useRef(null);
  const [position, setPosition] = useState({ left: -9999, top: 0 });
  const { highlight } = target;

  useLayoutEffect(() => {
    const { width, height } = box.current.getBoundingClientRect();
    const above = target.top - height - 8;
    setPosition({
      left: Math.max(8, Math.min(target.left - width / 2, window.innerWidth - width - 8)),
      top: above > 8 ? above : Math.min(target.bottom + 8, window.innerHeight - height - 8),
    });
  }, [target]);

  useEffect(() => {
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) onClose();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [onClose]);

  const run = (action) => async () => { onClose(true); await action(); };

  return createPortal(
    <div
      ref={box}
      role="toolbar"
      aria-label="Highlight"
      onMouseDown={(e) => e.preventDefault()} // keeps the text selected
      style={position}
      className="fixed z-[60] flex items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-lift animate-fade-in dark:border-gray-600 dark:bg-gray-800"
    >
      {Object.entries(COLORS).map(([name, value]) => (
        <button
          key={name}
          type="button"
          title={`${name[0].toUpperCase()}${name.slice(1)}`}
          aria-label={`Highlight ${name}`}
          aria-pressed={highlight?.color === name}
          onClick={run(() => (highlight ? highlights.setColor(highlight, name) : highlights.add(target.place, name)))}
          className="rounded-lg p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <span className={`block h-5 w-5 rounded-full ${highlight?.color === name ? 'ring-2 ring-gray-700 ring-offset-1 dark:ring-white dark:ring-offset-gray-800' : ''}`} style={{ backgroundColor: value }} />
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-600" />
      {onQuote && (
        <button
          type="button"
          className="btn-quiet !px-2 !py-1.5"
          onClick={run(async () => {
            const saved = highlight || await highlights.add(target.place, 'yellow');
            if (saved) onQuote([saved]);
          })}
        >
          <StickyNote className="h-4 w-4" />Add to note
        </button>
      )}
      <button type="button" className="icon-button" title="Copy text" aria-label="Copy text" onClick={run(() => navigator.clipboard.writeText(target.text))}><Copy className="h-4 w-4" /></button>
      {highlight && (
        <button type="button" className="icon-button" title="Remove highlight" aria-label="Remove highlight" onClick={run(() => highlights.remove(highlight))}><Trash2 className="h-4 w-4" /></button>
      )}
    </div>,
    document.body,
  );
};

/** Opens the list. */
export const HighlightsButton = ({ count, open, onClick }) => (
  <button
    type="button"
    className={`icon-button gap-1 ${open ? 'bg-gray-100 dark:bg-gray-700' : ''}`}
    aria-pressed={open}
    title="Highlights"
    aria-label={`Highlights (${count})`}
    onClick={onClick}
  >
    <Highlighter className="h-4 w-4" />
    {count > 0 && <span className="text-xs tabular-nums">{count}</span>}
  </button>
);

/** Every highlight of this resource, in reading order. */
export const HighlightList = ({ highlights, sort, onOpen, onQuote, onClose }) => {
  const items = useMemo(() => [...highlights.items].sort(sort), [highlights.items, sort]);
  const open = useCallback((highlight) => onOpen({ unit: highlight.unit, value: highlight.value, highlight: highlight.uid }), [onOpen]);
  return (
    <aside aria-label="Highlights" className="absolute inset-y-0 right-0 z-20 flex w-72 max-w-full flex-col border-l border-gray-200 bg-white shadow-lift dark:border-gray-700 dark:bg-gray-800">
      <header className="flex items-center justify-between border-b border-gray-200 py-2 pl-4 pr-2 dark:border-gray-700">
        <h2 className="font-semibold">Highlights</h2>
        <button type="button" className="icon-button" aria-label="Close highlights" onClick={onClose}><X className="h-4 w-4" /></button>
      </header>
      {items.length === 0 ? (
        <p className="hint p-4">Select some text, then choose a colour to highlight it.</p>
      ) : (
        <>
          <ul className="flex-1 overflow-y-auto">
            {items.map((highlight) => (
              <li key={highlight.uid} className="group flex border-b border-gray-100 dark:border-gray-700/60">
                <button type="button" onClick={() => open(highlight)} className="flex min-w-0 flex-1 gap-3 py-3 pl-4 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <span className="w-1 flex-shrink-0 rounded-full" style={{ backgroundColor: colorOf(highlight) }} />
                  <span className="min-w-0">
                    <span className="line-clamp-4 break-words">{highlight.text}</span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">{highlight.label}</span>
                  </span>
                </button>
                <button type="button" className="icon-button m-1 self-start" title="Remove highlight" aria-label={`Remove highlight: ${highlight.text.slice(0, 60)}`} onClick={() => highlights.remove(highlight)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {onQuote && (
            <div className="border-t border-gray-200 p-3 dark:border-gray-700">
              <button type="button" className="btn-secondary w-full" onClick={() => onQuote(items)}><StickyNote className="h-4 w-4" />Add all to a note</button>
            </div>
          )}
        </>
      )}
    </aside>
  );
};
