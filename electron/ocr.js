// Reads text out of photos and scans, on this computer, without the internet.
const path = require('path');

let worker = null;
let idleTimer = null;
let queue = Promise.resolve();

async function getWorker() {
  if (!worker) {
    const { createWorker } = require('tesseract.js');
    const data = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));
    worker = await createWorker('eng', 1, {
      langPath: path.join(data, '4.0.0_best_int'),
      gzip: true,
      cacheMethod: 'none',
      errorHandler: (error) => console.error('Text recognition error:', error),
    });
  }
  return worker;
}

async function stop() {
  clearTimeout(idleTimer);
  const current = worker;
  worker = null;
  await current?.terminate();
}

/** image: a file path or a Buffer. Runs one image at a time. */
function recognize(image) {
  const run = async () => {
    clearTimeout(idleTimer);
    const { data } = await (await getWorker()).recognize(image);
    // The engine holds a lot of memory, so release it when the work is done
    idleTimer = setTimeout(() => stop().catch(() => {}), 60000);
    return data.confidence >= 35 ? data.text.trim() : '';
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

module.exports = { recognize, stop };
