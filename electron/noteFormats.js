// Conversions between the HTML stored by the note editor and Markdown / plain text.
// Kept free of Electron imports so it can be exercised with plain Node.
const { Marked } = require('marked');
const TurndownService = require('turndown');
const { gfm } = require('turndown-plugin-gfm');

const escapeHtml = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEntities = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, code) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? match;
    const value = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : match;
  });

const markdown = new Marked({
  gfm: true,
  renderer: {
    // Emit the markup the editor's task list extension understands
    checkbox: () => '',
    listitem(text, task, checked) {
      return task
        ? `<li data-type="taskItem" data-checked="${!!checked}">${text}</li>`
        : `<li>${text}</li>`;
    },
    list(body, ordered, start) {
      if (/^\s*<li data-type="taskItem"/.test(body)) return `<ul data-type="taskList">${body}</ul>`;
      if (ordered) return `<ol${start && start !== 1 ? ` start="${start}"` : ''}>${body}</ol>`;
      return `<ul>${body}</ul>`;
    },
  },
});

const turndown = new TurndownService({
  headingStyle: 'atx',
  hr: '---',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
});
turndown.use(gfm);
turndown.keep(['u']);
turndown.addRule('taskItemLabel', {
  filter: (node) => node.nodeName === 'LABEL' && node.parentNode?.getAttribute?.('data-type') === 'taskItem',
  replacement: () => '',
});
turndown.addRule('taskItem', {
  filter: (node) => node.nodeName === 'LI' && node.getAttribute('data-type') === 'taskItem',
  replacement: (content, node) => {
    const body = content.trim().replace(/\n{2,}/g, '\n').replace(/\n/g, '\n  ');
    return `- [${node.getAttribute('data-checked') === 'true' ? 'x' : ' '}] ${body}\n`;
  },
});
// A saved moment becomes a link when the source is a website: [12:30](https://…&t=750)
turndown.addRule('moment', {
  filter: (node) => node.nodeName === 'SPAN' && node.hasAttribute('data-moment'),
  replacement: (content, node) => {
    const url = node.getAttribute('data-url');
    return url ? `[${node.textContent}](${url})` : `\`${node.textContent}\``;
  },
});
// A link to another note, as other note apps write it
turndown.addRule('noteLink', {
  filter: (node) => node.nodeName === 'SPAN' && node.hasAttribute('data-note'),
  replacement: (content, node) => `[[${node.textContent}]]`,
});
// The editor wraps cell text in <p>; Markdown table cells must stay on one line
turndown.addRule('singleLineCell', {
  filter: ['th', 'td'],
  replacement: (content, node) => {
    const isFirst = !node.previousElementSibling;
    const text = content.trim().replace(/\n+/g, ' ').replace(/(^|[^\\])\|/g, '$1\\|');
    return `${isFirst ? '| ' : ' '}${text} |`;
  },
});

function markdownToHtml(source) {
  return markdown.parse(source.replace(/^\uFEFF/, ''));
}

function htmlToMarkdown(html) {
  // <colgroup> stops the GFM table rule from recognising the header row
  return turndown.turndown((html || '').replace(/<colgroup>[\s\S]*?<\/colgroup>/g, '')).trim() + '\n';
}

function textToHtml(text) {
  return text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim()).replace(/\r?\n/g, '<br>')}</p>`)
    .join('');
}

function htmlToText(html) {
  return decodeEntities(
    (html || '')
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
      .replace(/<(br|\/p|\/h\d|\/li|\/tr|\/pre|\/blockquote)\b[^>]*>/gi, '\n')
      .replace(/<\/t[dh]>/gi, ' ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Use a leading <h1> as the title, removing it from the body. */
function splitTitle(html, fallback) {
  const match = html.match(/^\s*<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = match && htmlToText(match[1]);
  return title ? { title, html: html.slice(match[0].length).trim() } : { title: fallback, html };
}

module.exports = { markdownToHtml, htmlToMarkdown, textToHtml, htmlToText, splitTitle, escapeHtml };
