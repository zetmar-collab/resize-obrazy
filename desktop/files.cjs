const path = require('node:path');
const fs = require('node:fs/promises');

async function createUnique(folder, name) {
  const ext = path.extname(name), base = path.basename(name, ext);
  for (let n = 1; ; n++) {
    const file = path.join(folder, n === 1 ? name : base + '-' + n + ext);
    try { return { file, handle: await fs.open(file, 'wx') }; }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
}

async function writeChunks(handle, chunks) {
  for (const chunk of chunks) {
    let offset = 0;
    while (offset < chunk.byteLength) {
      const { bytesWritten } = await handle.write(chunk, offset, chunk.byteLength - offset);
      if (!bytesWritten) throw new Error('Zapis nie powiódł się.');
      offset += bytesWritten;
    }
  }
}

async function discard(entry) {
  await entry.handle.close().catch(() => {});
  await fs.unlink(entry.file).catch(e => { if (e.code !== 'ENOENT') throw e; });
}

async function finish(entry, parts) {
  try {
    await writeChunks(entry.handle, parts());
    await entry.handle.close();
    return entry.file;
  } catch (e) {
    await discard(entry);
    throw e;
  }
}
module.exports = { createUnique, writeChunks, discard, finish };
