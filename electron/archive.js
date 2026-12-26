// Streaming zip helpers, so large PDFs never have to fit in memory.
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const yazl = require('yazl');
const yauzl = require('yauzl');

/** entries: [{ name, file }] or [{ name, data }] */
async function createZip(destination, entries) {
  const zip = new yazl.ZipFile();
  for (const { name, file, data } of entries) {
    if (file) zip.addFile(file, name);
    else zip.addBuffer(Buffer.from(data), name);
  }
  zip.end();
  // Write beside the target first, so a failed backup never replaces a good one
  const temp = `${destination}.part`;
  const failure = new Promise((resolve, reject) => zip.on('error', reject));
  try {
    await Promise.race([pipeline(zip.outputStream, fs.createWriteStream(temp)), failure]);
    fs.renameSync(temp, destination);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}

/** Extract into a directory. yauzl rejects names that would escape it. */
async function extractZip(file, directory, { maxBytes = 8 * 1024 ** 3 } = {}) {
  const zip = await new Promise((resolve, reject) =>
    yauzl.open(file, { lazyEntries: true }, (error, z) => (error ? reject(error) : resolve(z))));
  let total = 0;
  try {
    await new Promise((resolve, reject) => {
      zip.on('error', reject);
      zip.on('end', resolve);
      zip.on('entry', (entry) => {
        const next = () => zip.readEntry();
        if (entry.fileName.endsWith('/')) return next();
        total += entry.uncompressedSize;
        if (total > maxBytes) return reject(new Error('The zip file is too large'));
        // Characters Windows does not allow in names
        const name = entry.fileName.split('/').map((part) => part.replace(/[<>:"|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '') || '_');
        const target = path.join(directory, ...name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        zip.openReadStream(entry, (error, stream) => {
          if (error) return reject(error);
          pipeline(stream, fs.createWriteStream(target)).then(next, reject);
        });
      });
      zip.readEntry();
    });
  } finally {
    zip.close();
  }
}

module.exports = { createZip, extractZip };
