import React, { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Code, List, ListOrdered, ListChecks, Quote,
  Code2, Link as LinkIcon, Image as ImageIcon, Table as TableIcon, Minus, Undo2, Redo2, Timer,
} from 'lucide-react';
import { Moment, NoteLink } from './editor/nodes';
import { SuggestMenu, useSuggestMenu } from './editor/SuggestMenu';
import { noteItems, slashItems } from './editor/suggestions';
import { useToast } from '../context/ToastContext';

const extensions = [
  StarterKit,
  Underline,
  Link.configure({ openOnClick: false, autolink: true }),
  Image.configure({ inline: true, allowBase64: true }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Moment,
  NoteLink,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Placeholder.configure({ placeholder: ({ node }) => (node.type.name === 'heading' ? 'Heading' : 'Write, or press / for options') }),
];

const ToolButton = ({ label, icon: Icon, active, ...props }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    // Keep the text selection while the button is pressed
    onMouseDown={(e) => e.preventDefault()}
    className={`p-1.5 rounded transition-colors disabled:opacity-40 ${
      active
        ? 'bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-200'
        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
    }`}
    {...props}
  >
    <Icon className="w-4 h-4" />
  </button>
);

const Divider = () => <span className="w-px h-5 mx-1 bg-gray-200 dark:bg-gray-700" />;

/**
 * moments: { capture?, jump } connects the editor to what is open beside it.
 * note: the note being edited. onOpenNote: called with the uid of a clicked note link.
 * api: ref filled with { noteId, insertQuotes }.
 */
const RichTextEditor = ({ note, initialContent, onChange, moments, onOpenNote, api }) => {
  const toast = useToast();
  const live = useRef({});
  const suggest = useSuggestMenu();
  const [allExtensions] = useState(() => [
    ...extensions,
    suggest.extension('slashMenu', { char: '/', allowSpaces: true, items: (props) => slashItems(live)(props) }),
    suggest.extension('noteMenu', { char: '[[', allowSpaces: true, allowedPrefixes: null, items: noteItems(live) }),
  ]);
  const [linkUrl, setLinkUrl] = useState(null); // null = link box closed

  const insertImages = async (view, files, position) => {
    for (const file of files) {
      try {
        const extension = file.type.split('/')[1];
        const src = await window.electronAPI.saveNoteImage(await file.arrayBuffer(), extension);
        if (view.isDestroyed) return;
        const node = view.state.schema.nodes.image.create({ src });
        view.dispatch(position === undefined
          ? view.state.tr.replaceSelectionWith(node)
          : view.state.tr.insert(Math.min(position, view.state.doc.content.size), node));
      } catch (error) {
        console.error('Error adding image:', error);
        toast.error('Could not add that image');
      }
    }
  };

  const imagesIn = (transfer) => Array.from(transfer?.files || []).filter((f) => f.type.startsWith('image/'));

  const editor = useEditor({
    extensions: allExtensions,
    content: initialContent,
    onBlur: suggest.hide,
    onUpdate: ({ editor }) => onChange({
      content: editor.getHTML(),
      plain_text: editor.getText({ blockSeparator: '\n' }),
    }),
    editorProps: {
      attributes: { class: 'note-content', spellcheck: 'true' },
      handlePaste: (view, event) => {
        const images = imagesIn(event.clipboardData);
        // Word and browsers add a picture of copied text; prefer the text then
        if (!images.length || event.clipboardData.getData('text/plain')) return false;
        insertImages(view, images);
        return true;
      },
      handleDrop: (view, event) => {
        const images = imagesIn(event.dataTransfer);
        if (!images.length) return false;
        event.preventDefault();
        event.stopPropagation();
        insertImages(view, images, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
      handleKeyDown: (view, event) => {
        if (!(event.altKey && event.key.toLowerCase() === 't' && live.current.moments?.capture)) return false;
        event.preventDefault();
        live.current.insertMoment();
        return true;
      },
      handleClick: (view, position, event) => {
        const moment = event.target.closest?.('[data-moment]');
        if (moment) {
          live.current.moments?.jump({ unit: moment.dataset.moment, value: moment.dataset.value, url: moment.dataset.url, highlight: moment.dataset.highlight });
          return true;
        }
        const noteLink = event.target.closest?.('[data-note]');
        if (noteLink) {
          live.current.onOpenNote?.(noteLink.dataset.note);
          return true;
        }
        const link = event.target.closest?.('a[href]');
        if (!link) return false;
        if (!(event.ctrlKey || event.metaKey)) return false;
        if (/^https?:/i.test(link.href)) window.electronAPI.openExternal(link.href);
        return true;
      },
    },
  });

  // Add highlights at the end, each with a link back. Those already in the note are skipped.
  useEffect(() => {
    if (!api || !editor) return undefined;
    api.current = {
      noteId: note.id,
      insertQuotes: (highlights) => {
        const present = new Set();
        editor.state.doc.descendants((node) => { if (node.attrs.highlight) present.add(node.attrs.highlight); });
        const added = highlights.filter((h) => !present.has(h.uid));
        if (!added.length) return 0;
        const { doc } = editor.state;
        const last = doc.lastChild;
        const end = doc.content.size;
        const emptyEnd = last?.type.name === 'paragraph' && last.childCount === 0;
        editor.chain().insertContentAt(emptyEnd ? { from: end - last.nodeSize, to: end } : end, [
          ...added.map((h) => ({
            type: 'blockquote',
            content: [{
              type: 'paragraph',
              content: [
                { type: 'text', text: `${h.text} ` },
                { type: 'moment', attrs: { unit: h.unit, value: String(h.value), url: null, highlight: h.uid, label: h.label } },
              ],
            }],
          })),
          { type: 'paragraph' },
        ]).focus('end').run();
        return added.length;
      },
    };
    return () => { api.current = null; };
  }, [api, editor, note.id]);

  if (!editor) return null;
  const run = () => editor.chain().focus();

  const insertMoment = async () => {
    const moment = await moments.capture();
    if (!moment) {
      toast.info('There is no video or page to link to right now');
      return;
    }
    run().insertContent([{ type: 'moment', attrs: { url: null, ...moment, value: String(moment.value) } }, { type: 'text', text: ' ' }]).run();
  };

  const pickImage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.multiple = true;
    input.onchange = () => insertImages(editor.view, Array.from(input.files));
    input.click();
  };

  const openLink = () => setLinkUrl(editor.getAttributes('link').href || '');

  const createLinked = async (title, insert) => {
    try {
      const id = await window.electronAPI.createNote({ title, resource_id: note.resource_id });
      insert(await window.electronAPI.getNote(id));
    } catch (error) {
      console.error('Error creating note:', error);
      toast.error('Could not create that note');
    }
  };

  live.current = { moments, insertMoment, pickImage, openLink, createLinked, onOpenNote, noteId: note.id };

  const applyLink = (e) => {
    e.preventDefault();
    const url = linkUrl.trim();
    const href = url && !/^[a-z][\w+.-]*:/i.test(url) ? `https://${url}` : url;
    if (!href) run().extendMarkRange('link').unsetLink().run();
    else if (editor.state.selection.empty && !editor.isActive('link')) {
      run().insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else run().extendMarkRange('link').setLink({ href }).run();
    setLinkUrl(null);
  };

  const heading = [1, 2, 3].find((level) => editor.isActive('heading', { level })) || 0;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-1.5 border-b border-gray-200 dark:border-gray-700">
        {moments?.capture && (
          <>
            <ToolButton label="Link to this moment or page (Alt+T)" icon={Timer} onClick={insertMoment} />
            <Divider />
          </>
        )}
        <select
          aria-label="Text style"
          value={heading}
          onChange={(e) => {
            const level = Number(e.target.value);
            if (level) run().setHeading({ level }).run();
            else run().setParagraph().run();
          }}
          className="text-sm rounded px-1.5 py-1 mr-1 bg-transparent dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
        >
          <option value={0}>Text</option>
          <option value={1}>Heading 1</option>
          <option value={2}>Heading 2</option>
          <option value={3}>Heading 3</option>
        </select>
        <ToolButton label="Bold (Ctrl+B)" icon={Bold} active={editor.isActive('bold')} onClick={() => run().toggleBold().run()} />
        <ToolButton label="Italic (Ctrl+I)" icon={Italic} active={editor.isActive('italic')} onClick={() => run().toggleItalic().run()} />
        <ToolButton label="Underline (Ctrl+U)" icon={UnderlineIcon} active={editor.isActive('underline')} onClick={() => run().toggleUnderline().run()} />
        <ToolButton label="Strikethrough" icon={Strikethrough} active={editor.isActive('strike')} onClick={() => run().toggleStrike().run()} />
        <ToolButton label="Inline code" icon={Code} active={editor.isActive('code')} onClick={() => run().toggleCode().run()} />
        <Divider />
        <ToolButton label="Bullet list" icon={List} active={editor.isActive('bulletList')} onClick={() => run().toggleBulletList().run()} />
        <ToolButton label="Numbered list" icon={ListOrdered} active={editor.isActive('orderedList')} onClick={() => run().toggleOrderedList().run()} />
        <ToolButton label="Checklist" icon={ListChecks} active={editor.isActive('taskList')} onClick={() => run().toggleTaskList().run()} />
        <ToolButton label="Quote" icon={Quote} active={editor.isActive('blockquote')} onClick={() => run().toggleBlockquote().run()} />
        <ToolButton label="Code block" icon={Code2} active={editor.isActive('codeBlock')} onClick={() => run().toggleCodeBlock().run()} />
        <Divider />
        <ToolButton
          label="Link (Ctrl+click a link to open it)"
          icon={LinkIcon}
          active={editor.isActive('link')}
          onClick={() => (linkUrl === null ? openLink() : setLinkUrl(null))}
        />
        <ToolButton label="Image" icon={ImageIcon} onClick={pickImage} />
        <ToolButton label="Table" icon={TableIcon} active={editor.isActive('table')} onClick={() => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} disabled={editor.isActive('table')} />
        <ToolButton label="Divider line" icon={Minus} onClick={() => run().setHorizontalRule().run()} />
        <Divider />
        <ToolButton label="Undo (Ctrl+Z)" icon={Undo2} disabled={!editor.can().undo()} onClick={() => run().undo().run()} />
        <ToolButton label="Redo (Ctrl+Y)" icon={Redo2} disabled={!editor.can().redo()} onClick={() => run().redo().run()} />
      </div>

      {linkUrl !== null && (
        <form onSubmit={applyLink} className="flex gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700">
          <input
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setLinkUrl(null)}
            placeholder="Paste a link, or leave empty to remove it"
            aria-label="Link address"
            className="input !py-1 text-sm"
          />
          <button type="submit" className="btn-primary !py-1">Apply</button>
        </form>
      )}

      {editor.isActive('table') && (
        <div className="flex flex-wrap gap-3 px-4 py-1.5 text-xs border-b border-gray-200 dark:border-gray-700 text-primary-600 dark:text-primary-300">
          <button type="button" onClick={() => run().addRowAfter().run()}>Add row</button>
          <button type="button" onClick={() => run().addColumnAfter().run()}>Add column</button>
          <button type="button" onClick={() => run().deleteRow().run()}>Delete row</button>
          <button type="button" onClick={() => run().deleteColumn().run()}>Delete column</button>
          <button type="button" onClick={() => run().deleteTable().run()} className="text-red-600 dark:text-red-400">Delete table</button>
        </div>
      )}

      {suggest.menu && <SuggestMenu menu={suggest.menu} activate={suggest.activate} />}
      <EditorContent editor={editor} className="flex-1 min-h-0 overflow-y-auto flex flex-col" />
    </div>
  );
};

export default RichTextEditor;
