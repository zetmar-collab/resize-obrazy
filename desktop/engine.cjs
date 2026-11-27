const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const { dimensions, extras } = require('../image-math.js');
sharp.cache({ memory: 64, files: 0, items: 50 });
sharp.concurrency(2);
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif', '.tif', '.tiff']);
const OUTPUTS = ['jpeg', 'png', 'webp', 'avif', 'tiff'];
const LOSSY = ['jpeg', 'webp', 'avif'];
const INPUT_PIXELS = 80000000;
const SCAN_LIMIT = 10000;

// Komunikaty, które interfejs potrafi przetłumaczyć. Inne błędy Sharp zamieniamy na ogólny komunikat.
const KNOWN = new Set([
  'Nieobsługiwany format obrazu.', 'Nieprawidłowy format wyjściowy.', 'Jakość musi mieścić się w zakresie 40–100.',
  'DPI musi być liczbą całkowitą od 1 do 2400.', 'Nieprawidłowa jednostka.', 'Wymiary muszą być dodatnimi liczbami.',
  'Nieprawidłowy sposób dopasowania.', 'Skala musi mieścić się w zakresie 1–200%.',
  'Wynik jest za duży: maksymalnie 20 000 px na bok i 80 megapikseli.', 'Nieprawidłowy punkt kadrowania.',
  'Limit rozmiaru pliku musi mieścić się w zakresie 0–100 000 KB.', 'Ramka musi mieścić się w zakresie 0–50 mm.',
  'Nieprawidłowy kolor ramki.', 'Znak wodny może mieć maksymalnie 100 znaków.', 'Nieprawidłowe położenie znaku wodnego.',
  'Krycie znaku wodnego musi mieścić się w zakresie 10–100%.', 'Wielkość znaku wodnego musi mieścić się w zakresie 1–20%.',
  'Ramka jest za szeroka dla tego rozmiaru.', 'Nieprawidłowe ustawienia.'
]);
function friendly(error) {
  const message = String(error && error.message || error);
  if (KNOWN.has(message)) return new Error(message);
  if (/pixel limit/i.test(message)) return new Error('Obraz przekracza limit 80 megapikseli.');
  return new Error('Nie udało się wczytać obrazu.');
}

async function scanFolder(folder, recursive = false, { limit = SCAN_LIMIT, readdir = fs.readdir } = {}) {
  const files = [], skipped = [];
  let truncated = false;
  async function walk(dir) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); }
    catch (error) {
      // Katalog główny musi być czytelny; niedostępne podkatalogi są pomijane.
      if (dir === folder) throw error;
      skipped.push(dir); return;
    }
    for (const entry of entries) {
      if (truncated) return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && recursive) await walk(full);
      else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
        if (files.length >= limit) { truncated = true; return; }
        files.push(full);
      }
    }
  }
  await walk(folder);
  files.sort((a, b) => a.localeCompare(b, 'pl', { numeric: true, sensitivity: 'base' }));
  return { files, skipped, truncated };
}

function escapeXml(text) {
  return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
}

// Tekst znaku wodnego jako SVG o wymiarach całego wyniku.
function watermarkSvg(target, x) {
  const size = Math.max(8, Math.round(target.w * x.wmSize / 100));
  const pad = target.border + Math.round(size * 0.6);
  const anchor = x.wmPos.endsWith('east') ? 'end' : x.wmPos.endsWith('west') ? 'start' : 'middle';
  const left = anchor === 'end' ? target.w - pad : anchor === 'start' ? pad : target.w / 2;
  const top = x.wmPos.startsWith('north') ? pad + size * 0.8 : x.wmPos.startsWith('south') ? target.h - pad : target.h / 2 + size * 0.35;
  const opacity = (x.wmOpacity / 100).toFixed(2);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${target.w}" height="${target.h}">` +
    `<text x="${left}" y="${top}" font-family="Segoe UI, Arial, sans-serif" font-weight="600" font-size="${size}" text-anchor="${anchor}" ` +
    `fill="#ffffff" fill-opacity="${opacity}" stroke="#000000" stroke-opacity="${(opacity * 0.5).toFixed(2)}" stroke-width="${Math.max(1, size * 0.06).toFixed(1)}" paint-order="stroke">` +
    `${escapeXml(x.wmText)}</text></svg>`);
}

function outputFormat(meta, requested) {
  if (requested !== 'same') return requested;
  if (['jpeg', 'png', 'webp', 'tiff'].includes(meta.format)) return meta.format;
  if (meta.format === 'heif' && meta.compression === 'av1') return 'avif';
  return 'png';
}

function encoderOptions(format, quality) {
  if (format === 'png') return { compressionLevel: 9, adaptiveFiltering: true, palette: false };
  if (format === 'tiff') return { compression: 'lzw' };
  if (format === 'jpeg') return { quality, mozjpeg: true };
  return { quality };
}

// BMP jest dekodowany przez Chromium podczas importu; libvips obsługuje pozostałe formaty.
async function resize(input, settings) {
  try { return await transform(input, settings); }
  catch (error) { throw friendly(error); }
}

async function transform(input, settings) {
  if (!settings || typeof settings !== 'object') throw new Error('Nieprawidłowe ustawienia.');
  const meta = await sharp(input, { limitInputPixels: INPUT_PIXELS }).metadata();
  if (!['jpeg', 'png', 'webp', 'gif', 'heif', 'tiff'].includes(meta.format)) throw new Error('Nieobsługiwany format obrazu.');
  const rotated = meta.orientation >= 5 && meta.orientation <= 8;
  const w = rotated ? meta.height : meta.width, h = rotated ? meta.width : meta.height;
  const target = dimensions(w, h, settings);
  const x = extras(settings);
  const format = outputFormat(meta, settings.format);
  if (!OUTPUTS.includes(format)) throw new Error('Nieprawidłowy format wyjściowy.');
  const quality = Number(settings.quality);
  if (!Number.isInteger(quality) || quality < 40 || quality > 100) throw new Error('Jakość musi mieścić się w zakresie 40–100.');
  const dpi = Number(settings.dpi);
  const borderColor = x.borderColor;
  const position = x.position === 'attention' ? sharp.strategy.attention : x.position;

  function build(q) {
    let pipeline = sharp(input, { limitInputPixels: INPUT_PIXELS }).rotate();
    if (target.border) {
      const fit = target.crop ? 'cover' : target.stretch ? 'fill' : 'contain';
      pipeline = pipeline.resize(target.innerW, target.innerH, { fit, ...(target.crop ? { position } : {}), kernel: 'lanczos3', background: borderColor })
        .extend({ top: target.border, bottom: target.border, left: target.border, right: target.border, background: borderColor });
    } else {
      pipeline = pipeline.resize(target.w, target.h, {
        fit: target.crop ? 'cover' : 'fill', ...(target.crop ? { position } : {}), kernel: 'lanczos3'
      });
    }
    if (x.wmText) pipeline = pipeline.composite([{ input: watermarkSvg(target, x), top: 0, left: 0 }]);
    if (format === 'jpeg') pipeline = pipeline.flatten({ background: '#ffffff' });
    if (settings.keepMetadata) {
      // Zachowanie pełnych EXIF/XMP/IPTC (także GPS) tylko na wyraźne życzenie.
      pipeline = pipeline.withMetadata({ density: dpi, orientation: 1 });
    } else {
      pipeline = pipeline.withIccProfile('srgb').withDensity(dpi);
      if (format !== 'tiff') pipeline = pipeline.withExif({ IFD0: { XResolution: `${dpi}/1`, YResolution: `${dpi}/1`, ResolutionUnit: '2', Software: 'Resize Obrazy' } });
    }
    return pipeline.toFormat(format, encoderOptions(format, q)).toBuffer({ resolveWithObject: true });
  }

  let usedQuality = LOSSY.includes(format) ? quality : null, overLimit = false;
  let result = await build(quality);
  const limit = x.maxKB * 1024;
  if (limit && LOSSY.includes(format) && result.data.length > limit) {
    // Wyszukiwanie binarne najwyższej jakości, która mieści się w limicie.
    let lo = 40, hi = quality - 1, best = null;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const attempt = await build(mid);
      if (attempt.data.length <= limit) { best = { attempt, q: mid }; lo = mid + 1; }
      else hi = mid - 1;
    }
    if (best) { result = best.attempt; usedQuality = best.q; }
    else { if (quality > 40) result = await build(40); usedQuality = 40; overLimit = true; }
  }
  const { data, info } = result;
  const thumb = await sharp(data).resize(112, 112, { fit: 'cover' }).webp({ quality: 70 }).toBuffer();
  return { data, thumb, width: info.width, height: info.height, sourceWidth: w, sourceHeight: h,
    sourceDpi: meta.density || null, dpi, format, quality: usedQuality, overLimit, animated: (meta.pages || 1) > 1 };
}

// Podgląd do porównania przed/po (TIFF i AVIF nie zawsze wyświetlają się w Chromium).
async function preview(input) {
  try {
    return await sharp(input, { limitInputPixels: INPUT_PIXELS }).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch (error) { throw friendly(error); }
}

function checkSegment(name) {
  if (typeof name !== 'string' || !name || name === '.' || name === '..' || path.basename(name) !== name || /[<>:"/\\|?*\x00-\x1f]/.test(name) || /[. ]$/.test(name)) throw new Error('Nieprawidłowa nazwa pliku.');
}

function relativeParts(relative) {
  if (!relative) return [];
  const parts = String(relative).split(/[\\/]/).filter(Boolean);
  parts.forEach(checkSegment);
  return parts;
}

async function saveUnique(folder, name, data, subdir = '') {
  checkSegment(name);
  const parts = relativeParts(subdir);
  const dir = path.join(folder, ...parts);
  const relative = path.relative(path.resolve(folder), path.resolve(dir));
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Nieprawidłowa nazwa pliku.');
  if (parts.length) await fs.mkdir(dir, { recursive: true });
  const ext = path.extname(name), base = path.basename(name, ext);
  for (let count = 0; ; count++) {
    const candidate = path.join(dir, count ? `${base}-${count + 1}${ext}` : name);
    try { await fs.writeFile(candidate, data, { flag: 'wx' }); return candidate; }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}
module.exports = { resize, preview, scanFolder, saveUnique, relativeParts, SCAN_LIMIT };
