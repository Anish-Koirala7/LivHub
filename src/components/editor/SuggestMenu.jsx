import React, { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';

/**
 * A menu that opens while typing, such as after "/" or "[[".
 * Returns { menu, extension, hide }: pass extension(...) to the editor and menu to <SuggestMenu>.
 */
export const useSuggestMenu = () => {
  const [menu, setMenu] = useState(null);
  const current = useRef(null);

  const tools = useMemo(() => {
    const show = (next) => { current.current = next; setMenu(next); };
    const extension = (name, options) => {
      const key = new PluginKey(name);
      let dismissed = null; // where Escape was pressed
      const update = (props) => {
        // Results can arrive late, after more typing or after the menu was left
        if (props.editor.isDestroyed) return;
        const state = key.getState(props.editor.state);
        if (!state?.active || state.query !== props.query || dismissed === state.range.from) return;
        if (!props.items.length) {
          if (current.current?.key === key) show(null);
          return;
        }
        show({ key, items: props.items, active: 0, choose: props.command, view: props.editor.view, from: state.range.from });
      };
      return Extension.create({
        name,
        priority: 1000, // Enter chooses an item before it starts a new line
        addProseMirrorPlugins() {
          return [Suggestion({
            editor: this.editor,
            pluginKey: key,
            allow: ({ editor }) => !editor.isActive('codeBlock') && !editor.isActive('code'),
            command: ({ editor, range, props }) => props.run({ editor, range }),
            ...options,
            render: () => ({
              onStart: (props) => { dismissed = null; update(props); },
              onUpdate: update,
              onExit: () => { dismissed = null; if (current.current?.key === key) show(null); },
              onKeyDown: ({ event }) => {
                const open = current.current;
                if (open?.key !== key || event.isComposing) return false;
                const move = (step) => show({ ...open, active: (open.active + step + open.items.length) % open.items.length });
                if (event.key === 'ArrowDown') move(1);
                else if (event.key === 'ArrowUp') move(-1);
                else if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') open.choose(open.items[open.active]);
                else if (event.key === 'Escape') { dismissed = open.from; show(null); } else return false;
                event.preventDefault();
                return true;
              },
            }),
          })];
        },
      });
    };
    return {
      extension,
      hide: () => current.current && show(null),
      activate: (active) => current.current?.active !== active && show({ ...current.current, active }),
    };
  }, []);

  return { menu, ...tools };
};

export const SuggestMenu = ({ menu, activate }) => {
  const box = useRef(null);
  const [position, setPosition] = useState({ left: -9999, top: 0 });
  const [moved, refresh] = useReducer((n) => n + 1, 0);

  useLayoutEffect(() => {
    if (menu.view.isDestroyed) return;
    const at = menu.view.coordsAtPos(Math.min(menu.from, menu.view.state.doc.content.size));
    const { width, height } = box.current.getBoundingClientRect();
    const below = at.bottom + 6;
    setPosition({
      left: Math.max(8, Math.min(at.left, window.innerWidth - width - 8)),
      top: below + height < window.innerHeight - 8 ? below : Math.max(8, at.top - height - 6),
    });
  }, [menu, moved]);

  useEffect(() => {
    const onScroll = (e) => !box.current?.contains(e.target) && refresh();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', refresh);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', refresh);
    };
  }, []);

  useEffect(() => { box.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [menu]);

  return createPortal(
    <div
      ref={box}
      role="listbox"
      aria-label="Suggestions"
      onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the note
      style={position}
      className="fixed z-[60] max-h-80 w-72 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-lift dark:border-gray-600 dark:bg-gray-800"
    >
      {menu.items.map((item, index) => {
        const Icon = item.icon;
        return (
          <React.Fragment key={item.id}>
            {item.group && item.group !== menu.items[index - 1]?.group && (
              <div className="px-2.5 pb-1 pt-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{item.group}</div>
            )}
            <button
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === menu.active}
              onMouseMove={() => activate(index)}
              onClick={() => menu.choose(item)}
              className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm ${index === menu.active ? 'bg-primary-100 dark:bg-primary-900' : ''}`}
            >
              <Icon className="h-4 w-4 flex-shrink-0 text-gray-500 dark:text-gray-400" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.title}</span>
                {item.detail && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{item.detail}</span>}
              </span>
              {item.hint && <kbd className="font-sans text-xs text-gray-500 dark:text-gray-400">{item.hint}</kbd>}
            </button>
          </React.Fragment>
        );
      })}
    </div>,
    document.body,
  );
};
