import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Loads a local PDF piece by piece, so large books open quickly. */
class LocalRangeTransport extends pdfjs.PDFDataRangeTransport {
  constructor(url, length, initialData) {
    super(length, initialData);
    this.url = url;
    this.controller = new AbortController();
  }

  async requestDataRange(begin, end) {
    try {
      const response = await fetch(this.url, {
        headers: { Range: `bytes=${begin}-${end - 1}` },
        signal: this.controller.signal,
      });
      this.onDataRange(begin, new Uint8Array(await response.arrayBuffer()));
    } catch (error) {
      if (error.name !== 'AbortError') console.error('Could not read PDF:', error);
    }
  }

  abort() {
    this.controller.abort();
  }
}

/** Returns a pdf.js loading task. */
export const openPdf = async (url) => {
  const first = await fetch(url, { headers: { Range: 'bytes=0-65535' } });
  if (!first.ok) throw new Error('The file could not be read');
  const length = Number(/\/(\d+)$/.exec(first.headers.get('content-range') || '')?.[1]);
  const initial = new Uint8Array(await first.arrayBuffer());
  const source = length > initial.byteLength
    ? { range: new LocalRangeTransport(url, length, initial), disableAutoFetch: true, disableStream: true }
    : { data: initial };
  return pdfjs.getDocument({
    ...source,
    cMapUrl: 'rhfile://pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: 'rhfile://pdfjs/standard_fonts/',
    wasmUrl: 'rhfile://pdfjs/wasm/',
    iccUrl: 'rhfile://pdfjs/iccs/',
    isEvalSupported: false,
  });
};

export { pdfjs };
