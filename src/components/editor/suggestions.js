import {
  Code2, FilePlus2, Heading1, Heading2, Heading3, Image, Link2, List, ListChecks, ListOrdered, Minus, Quote, StickyNote, Table, Timer, Type,
} from 'lucide-react';

const inList = (editor) => ['bulletList', 'orderedList', 'taskList'].some((name) => editor.isActive(name));

/** Remove the typed "/…", then change the block the cursor is in. */
const turnInto = (change) => ({ editor, range }) => change(editor.chain().focus().deleteRange(range), editor).run();

const heading = (level, icon) => ({
  id: `h${level}`, group: 'Text', title: `Heading ${level}`, words: `h${level} title`, hint: '#'.repeat(level), icon,
  run: turnInto((chain, editor) => (inList(editor) ? chain.clearNodes() : chain).setHeading({ level })),
});

const list = (id, title, words, hint, icon, name, command) => ({
  id, group: 'Lists', title, words, hint, icon,
  // Choosing the kind of list it already is should not turn it off
  run: turnInto((chain, editor) => (editor.isActive(name) ? chain : chain[command]())),
});

/** Everything the "/" menu offers. live: { pickImage, insertMoment?, moments? } */
export const slashItems = (live) => ({ query, editor }) => {
  const items = [
    { id: 'text', group: 'Text', title: 'Text', words: 'paragraph plain normal', icon: Type, run: turnInto((chain) => chain.clearNodes()) },
    heading(1, Heading1), heading(2, Heading2), heading(3, Heading3),
    {
      id: 'quote', group: 'Text', title: 'Quote', words: 'blockquote citation', hint: '>', icon: Quote,
      run: turnInto((chain, e) => (e.isActive('blockquote') ? chain : chain.setBlockquote())),
    },
    { id: 'code', group: 'Text', title: 'Code block', words: 'programming snippet', hint: '```', icon: Code2, run: turnInto((chain, e) => (inList(e) ? chain.clearNodes() : chain).setCodeBlock()) },
    list('bullet', 'Bullet list', 'unordered points', '-', List, 'bulletList', 'toggleBulletList'),
    list('numbered', 'Numbered list', 'ordered steps', '1.', ListOrdered, 'orderedList', 'toggleOrderedList'),
    list('checklist', 'Checklist', 'todo to-do tasks checkbox', '[ ]', ListChecks, 'taskList', 'toggleTaskList'),
    live.current.moments?.capture && {
      id: 'moment', group: 'Insert', title: 'Current time or page', words: 'timestamp moment video place', hint: 'Alt+T', icon: Timer,
      run: ({ editor: e, range }) => { e.chain().focus().deleteRange(range).run(); live.current.insertMoment(); },
    },
    { id: 'note', group: 'Insert', title: 'Link to a note', words: 'page connect reference', hint: '[[', icon: StickyNote, run: turnInto((chain) => chain.insertContent({ type: 'text', text: '[[' })) },
    { id: 'image', group: 'Insert', title: 'Image', words: 'picture photo', icon: Image, run: ({ editor: e, range }) => { e.chain().focus().deleteRange(range).run(); live.current.pickImage(); } },
    !editor.isActive('table') && {
      id: 'table', group: 'Insert', title: 'Table', words: 'grid rows columns', icon: Table,
      run: turnInto((chain) => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true })),
    },
    { id: 'line', group: 'Insert', title: 'Divider line', words: 'horizontal rule separator', hint: '---', icon: Minus, run: turnInto((chain) => chain.setHorizontalRule()) },
    { id: 'link', group: 'Insert', title: 'Web link', words: 'url address website', icon: Link2, run: ({ editor: e, range }) => { e.chain().focus().deleteRange(range).run(); live.current.openLink(); } },
  ].filter(Boolean);

  if (!query) return items;
  if (query.startsWith(' ')) return []; // "this / that" is ordinary text
  const wanted = query.toLowerCase().trimEnd();
  const squeezed = wanted.replace(/\s+/g, '');
  const found = items.map((item) => {
    const title = item.title.toLowerCase();
    if (title.startsWith(wanted) || title.replace(/\s+/g, '').startsWith(squeezed)) return [0, item];
    if (`${title} ${item.words}`.split(' ').some((word) => word.startsWith(wanted))) return [1, item];
    return null;
  }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  // Best match first, so headings that group the items would only repeat themselves
  return found.map((item) => ({ ...item, group: undefined }));
};

const insertLink = (editor, range, note) => editor.chain().focus().deleteRange(range)
  .insertContent([{ type: 'noteLink', attrs: { note: note.uid, label: note.title } }, { type: 'text', text: ' ' }]).run();

/** Notes to link after "[[". live: { noteId, resourceId } */
export const noteItems = (live) => async ({ query }) => {
  const text = query.replace(/\]\]?$/, '').trim();
  if (text.includes(']]')) return []; // the brackets were closed earlier in the line
  const found = (await window.electronAPI.getNotes(text ? { query: text } : {})).filter((n) => n.id !== live.current.noteId);
  const lower = text.toLowerCase();
  const score = (note) => {
    const title = note.title.toLowerCase();
    return title === lower ? 0 : title.startsWith(lower) ? 1 : title.includes(lower) ? 2 : 3;
  };
  const items = found.map((note) => [score(note), note]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([, note]) => ({
    id: note.uid,
    group: text ? 'Notes' : 'Recent notes',
    title: note.title,
    detail: note.resource_title || undefined,
    icon: StickyNote,
    run: ({ editor, range }) => insertLink(editor, range, note),
  }));
  if (text && !found.some((note) => note.title.toLowerCase() === lower)) {
    items.push({
      id: 'create',
      group: 'New',
      title: `Create “${text}”`,
      icon: FilePlus2,
      run: ({ editor, range }) => live.current.createLinked(text, (note) => insertLink(editor, range, note)),
    });
  }
  return items;
};
