const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const zlib = require('node:zlib');
const { randomUUID } = require('node:crypto');
const { resize, preview, scanFolder, saveUnique, relativeParts } = require('./engine.cjs');
const { createZip } = require('../zip.js');
const MAX_FILE = 300 * 1024 * 1024;
const IMAGE = /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)$/i;
const sources = new Map(), destinations = new Map(), zips = new Map();
let win, pendingOpen = [];
app.setName('Resize Obrazy');

if (!app.requestSingleInstanceLock()) app.quit();

function trusted(event) {
  if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw new Error('Niedozwolone wywołanie.');
}
function handle(channel, fn) {
  ipcMain.handle(channel, (event, ...args) => { trusted(event); return fn(...args); });
}
function register(file, folder) {
  const id = randomUUID(); sources.set(id, file);
  return { id, name: path.basename(file), relative: folder ? path.relative(folder, file) : path.basename(file) };
}
function isBmp(bytes) { return bytes.length > 2 && bytes[0] === 0x42 && bytes[1] === 0x4D; }
async function readSource(id) {
  const file = sources.get(id);
  if (!file) throw new Error('Plik nie jest już dostępny.');
  const stat = await fs.stat(file);
  if (stat.size > MAX_FILE) throw new Error('Plik przekracza limit 300 MB.');
  return fs.readFile(file);
}

// Pliki i foldery przekazane z Eksploratora (argumenty, menu „Wyślij do”, druga instancja).
async function filesFromArgs(argv, workingDirectory) {
  const appPath = path.resolve(app.getAppPath());
  const args = argv.slice(1).filter(arg => arg && !arg.startsWith('-'));
  const result = [];
  for (const arg of args) {
    const full = path.resolve(workingDirectory || process.cwd(), arg);
    if (!app.isPackaged && (full === appPath || full === path.resolve('.'))) continue;
    try {
      const stat = await fs.stat(full);
      if (stat.isFile() && IMAGE.test(full)) result.push(register(full));
      else if (stat.isDirectory()) {
        const scan = await scanFolder(full, false);
        result.push(...scan.files.map(file => register(file, path.dirname(full))));
      }
    } catch {}
  }
  return result;
}

handle('choose-folder', async (recursive, language) => {
  const result = await dialog.showOpenDialog(win, { title: language==='en' ? 'Choose image folder' : 'Wybierz folder obrazów', properties: ['openDirectory'] });
  if (result.canceled) return null;
  const folder = result.filePaths[0];
  const scan = await scanFolder(folder, recursive === true);
  return { folder, skipped: scan.skipped.length, truncated: scan.truncated, files: scan.files.map(file => register(file, folder)) };
});
handle('read-image', readSource);
handle('forget-images', ids => { if (Array.isArray(ids)) for (const id of ids) sources.delete(id); });
handle('resize-file', async (id, settings) => {
  // Plik jest czytany tutaj, żeby bajty nie wędrowały do interfejsu i z powrotem.
  const bytes = await readSource(id);
  if (isBmp(bytes)) return { needsDecode: true };
  return { ...(await resize(bytes, settings)), sourceSize: bytes.length };
});
handle('resize-image', async (source, settings) => {
  if (!(source instanceof Uint8Array) || source.byteLength > MAX_FILE) throw new Error('Nieprawidłowe dane obrazu (limit 300 MB).');
  return resize(Buffer.from(source), settings);
});
handle('preview-image', async source => {
  if (source && typeof source.id === 'string') return preview(await readSource(source.id));
  if (source && source.bytes instanceof Uint8Array && source.bytes.byteLength <= MAX_FILE) return preview(Buffer.from(source.bytes));
  throw new Error('Nieprawidłowe dane obrazu (limit 300 MB).');
});
handle('choose-output', async language => {
  const result = await dialog.showOpenDialog(win, { title: language==='en' ? 'Choose output folder' : 'Wybierz folder na gotowe obrazy', properties: ['openDirectory', 'createDirectory'] });
  if (result.canceled) return null;
  destinations.clear();
  const token = randomUUID(); destinations.set(token, result.filePaths[0]);
  return { token, folder: result.filePaths[0] };
});
handle('save-image', async (token, name, bytes, subdir) => {
  const folder = destinations.get(token);
  if (!folder || !(bytes instanceof Uint8Array)) throw new Error('Wybierz ponownie folder docelowy.');
  return saveUnique(folder, name, Buffer.from(bytes), subdir || '');
});

// ZIP zapisywany strumieniowo prosto na dysk.
handle('zip-begin', async (language, defaultName) => {
  const result = await dialog.showSaveDialog(win, {
    title: language==='en' ? 'Save ZIP archive' : 'Zapisz archiwum ZIP',
    defaultPath: typeof defaultName === 'string' ? path.basename(defaultName) : 'obrazy.zip',
    filters: [{ name: 'ZIP', extensions: ['zip'] }]
  });
  if (result.canceled || !result.filePath) return null;
  for (const token of [...zips.keys()]) await abortZip(token);
  const file = result.filePath.toLowerCase().endsWith('.zip') ? result.filePath : `${result.filePath}.zip`;
  const fileHandle = await fs.open(file, 'w');
  const token = randomUUID();
  zips.set(token, { handle: fileHandle, file, zip: createZip({ crc32: data => zlib.crc32(data) }) });
  return { token, file };
});
async function writeChunks(handle, chunks) { for (const chunk of chunks) await handle.write(chunk); }
handle('zip-add', async (token, name, bytes) => {
  const entry = zips.get(token);
  if (!entry || !(bytes instanceof Uint8Array)) throw new Error('Archiwum nie jest już otwarte.');
  relativeParts(name);
  await writeChunks(entry.handle, entry.zip.add(name, bytes));
});
handle('zip-end', async token => {
  const entry = zips.get(token);
  if (!entry) throw new Error('Archiwum nie jest już otwarte.');
  zips.delete(token);
  try { await writeChunks(entry.handle, entry.zip.finish()); }
  finally { await entry.handle.close(); }
  return entry.file;
});
async function abortZip(token) {
  const entry = zips.get(token);
  if (!entry) return;
  zips.delete(token);
  await entry.handle.close().catch(() => {});
  await fs.unlink(entry.file).catch(() => {});
}
handle('zip-abort', abortZip);

handle('take-opened-files', () => { const files = pendingOpen; pendingOpen = []; return files; });
handle('install-send-to', async () => {
  const target = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'SendTo', 'Resize Obrazy.lnk');
  const ok = shell.writeShortcutLink(link, 'create', {
    target, args: app.isPackaged ? '' : `"${app.getAppPath()}"`, icon: target, iconIndex: 0,
    description: 'Zmień rozmiar zdjęć w Resize Obrazy'
  });
  if (!ok) throw new Error('Nie udało się utworzyć skrótu.');
  return link;
});

app.on('second-instance', async (_event, argv, workingDirectory) => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  const files = await filesFromArgs(argv, workingDirectory);
  if (files.length) win.webContents.send('open-files', files);
});

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  pendingOpen = await filesFromArgs(process.argv, process.cwd());
  win = new BrowserWindow({ width: 1200, height: 920, minWidth: 780, minHeight: 620,
    title: 'Resize Obrazy', icon: path.join(__dirname, '../icons/icon-512.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.on('closed', () => { win = null; });
  win.loadFile(path.join(__dirname, '../index.html'));
});
app.on('window-all-closed', () => app.quit());
