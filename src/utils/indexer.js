// Extracts the text of PDF and photo notes in the background, so the vault can
// find them. Scanned pages are read with text recognition.
const MAX_PAGES = 300;
const MAX_SCANNED_PAGES = 40;
const MAX_TEXT = 300000;

let running = false;
let again = false;

const readPdf = async (id) => {
  const { openPdf } = await import('./pdf');
  const task = await openPdf(`rhfile://note/${id}`);
  try {
    const pdf = await task.promise;
    let text = '';
    let scanned = 0;
    for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES) && text.length < MAX_TEXT; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      let pageText = content.items.map((item) => (item.str ?? '') + (item.hasEOL ? '\n' : '')).join('');
      if (pageText.trim().length < 10 && scanned < MAX_SCANNED_PAGES) {
        scanned++;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, 2000 / Math.max(base.width, base.height)) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        pageText = await window.electronAPI.recognizeText(await blob.arrayBuffer());
      }
      text += `${pageText}\n`;
      page.cleanup();
    }
    return text.slice(0, MAX_TEXT).trim();
  } finally {
    task.destroy();
  }
};

export const indexNotes = async (onDone) => {
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      for (const { id, kind } of await window.electronAPI.getUnindexedNotes()) {
        let text = '';
        try {
          text = kind === 'pdf' ? await readPdf(id) : await window.electronAPI.readImageNote(id);
        } catch (error) {
          console.warn(`No text could be read from note ${id}:`, error.message);
        }
        await window.electronAPI.setNoteText(id, text);
        onDone?.(id);
      }
    } while (again);
  } finally {
    running = false;
  }
};
