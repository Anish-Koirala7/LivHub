// Finding, drawing and locating highlights on pdf.js pages. Positions are
// fractions of the page, so they fit at every zoom level.
import { colorOf } from './highlights';

/** Pieces of text on one line become one rectangle. */
const joinLines = (rects) => {
  const lines = [];
  for (const rect of rects) {
    const last = lines[lines.length - 1];
    const height = Math.min(rect.bottom - rect.top, last ? last.bottom - last.top : Infinity);
    const sameLine = last && Math.abs((rect.top + rect.bottom) / 2 - (last.top + last.bottom) / 2) < height / 2
      && rect.left < last.right + height * 2 && rect.right > last.left - height * 2;
    if (sameLine) {
      last.left = Math.min(last.left, rect.left);
      last.right = Math.max(last.right, rect.right);
      last.top = Math.min(last.top, rect.top);
      last.bottom = Math.max(last.bottom, rect.bottom);
    } else lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
  }
  return lines;
};

const textRects = (range, layer) => {
  const rects = [];
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!range.intersectsNode(node) || !node.data.trim()) continue;
    const part = document.createRange();
    part.setStart(node, node === range.startContainer ? range.startOffset : 0);
    part.setEnd(node, node === range.endContainer ? range.endOffset : node.length);
    if (part.collapsed) continue;
    rects.push(...[...part.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5));
  }
  return joinLines(rects);
};

/** What is selected in the document, ready to be highlighted. Null when nothing is. */
export const readPdfSelection = (viewer, container) => {
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) return null;
  const text = selection.toString().replace(/\s+/g, ' ').trim().slice(0, 5000);
  if (!text) return null;

  const rects = [];
  let bounds = null;
  for (let index = 0; index < viewer.pagesCount; index++) {
    const view = viewer.getPageView(index);
    const layer = view.div.querySelector('.textLayer');
    if (!layer || !range.intersectsNode(layer)) continue;
    const page = layer.getBoundingClientRect();
    for (const line of textRects(range, layer)) {
      const round = (n) => Math.round(n * 10000) / 10000;
      rects.push({
        page: view.id,
        x: round((line.left - page.left) / page.width),
        y: round((line.top - page.top) / page.height),
        w: round((line.right - line.left) / page.width),
        h: round((line.bottom - line.top) / page.height),
      });
      bounds = bounds
        ? { left: Math.min(bounds.left, line.left), right: Math.max(bounds.right, line.right), top: Math.min(bounds.top, line.top), bottom: Math.max(bounds.bottom, line.bottom) }
        : { ...line };
    }
  }
  if (!rects.length) return null;
  const { page } = rects[0];
  return {
    text,
    left: (bounds.left + bounds.right) / 2,
    top: bounds.top,
    bottom: bounds.bottom,
    place: { unit: 'page', value: page, rects, text, label: `p. ${page}` },
  };
};

/** Draw the highlights of one page. flash: uid of the one to point out. */
export const drawHighlights = (view, items, flash) => {
  view.div.querySelector(':scope > .highlight-layer')?.remove();
  const canvas = view.div.querySelector('.canvasWrapper');
  if (!canvas) return; // drawn when the page is rendered
  const layer = document.createElement('div');
  layer.className = 'highlight-layer';
  for (const item of items) {
    for (const rect of item.rects) {
      if (rect.page !== view.id) continue;
      const mark = document.createElement('i');
      mark.dataset.highlight = item.uid;
      if (item.uid === flash) mark.className = 'flash';
      Object.assign(mark.style, {
        left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%`, backgroundColor: colorOf(item),
      });
      layer.append(mark);
    }
  }
  if (layer.childElementCount) canvas.after(layer); // below the selectable text
};

/** The highlight under the pointer, with where to show its menu. */
export const highlightAt = (event, items) => {
  const page = event.target.closest?.('.page');
  const layer = page?.querySelector('.textLayer');
  if (!layer) return null;
  const box = layer.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  const number = Number(page.dataset.pageNumber);
  for (const highlight of [...items].reverse()) {
    const rect = highlight.rects.find((r) => r.page === number && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (rect) return { highlight, text: highlight.text, left: event.clientX, top: box.top + rect.y * box.height, bottom: box.top + (rect.y + rect.h) * box.height };
  }
  return null;
};

export const byPagePosition = (a, b) => Number(a.value) - Number(b.value)
  || (a.rects[0]?.y ?? 0) - (b.rects[0]?.y ?? 0) || (a.rects[0]?.x ?? 0) - (b.rects[0]?.x ?? 0);
