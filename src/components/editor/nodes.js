import { Node, mergeAttributes } from '@tiptap/core';

const data = (name, key) => ({
  default: null,
  parseHTML: (element) => element.getAttribute(`data-${key}`),
  renderHTML: (attributes) => (attributes[name] === null ? {} : { [`data-${key}`]: attributes[name] }),
});
const label = { default: '', parseHTML: (element) => element.textContent, renderHTML: () => ({}) };

/** A saved place in a video, PDF or book. Clicking it goes back there. */
export const Moment = Node.create({
  name: 'moment',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    unit: data('unit', 'moment'),
    value: data('value', 'value'),
    url: data('url', 'url'),
    highlight: data('highlight', 'highlight'), // the highlight it belongs to
    label,
  }),
  parseHTML: () => [{ tag: 'span[data-moment]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'moment', title: 'Go to this place' }), node.attrs.label],
  renderText: ({ node }) => node.attrs.label,
});

/** A link to another note. The label follows when that note is renamed. */
export const NoteLink = Node.create({
  name: 'noteLink',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({ note: data('note', 'note'), label }),
  parseHTML: () => [{ tag: 'span[data-note]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'note-link', title: 'Open this note' }), node.attrs.label],
  renderText: ({ node }) => node.attrs.label,
});
