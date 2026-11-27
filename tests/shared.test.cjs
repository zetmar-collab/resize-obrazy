const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { dimensions, extras, cropRect, formatName, sanitizeName } = require('../image-math.js');
const { createZip, crc32 } = require('../zip.js');
const base = { mode: 'px', dpi: 300, fit: 'contain' };

test('wymiary: przypadki brzegowe zaokrągleń i limitów', () => {
  assert.deepEqual([dimensions(3, 1, { ...base, width: 1 }).w, dimensions(3, 1, { ...base, width: 1 }).h], [1, 1]);
  assert.equal(dimensions(1000, 10, { ...base, width: 20000 }).w, 20000);
  assert.throws(() => dimensions(1000, 10, { ...base, width: 20001 }), /za duży/);
  assert.equal(dimensions(100, 100, { ...base, width: 8000, height: 10000, fit: 'stretch' }).h, 10000);
  assert.throws(() => dimensions(100, 100, { ...base, width: 8001, height: 10000, fit: 'stretch' }), /80 megapikseli/);
  // Procent ignoruje zakaz powiększania, bo użytkownik wprost wybrał skalę.
  assert.deepEqual(dimensions(600, 400, { ...base, mode: 'pct', percent: 200, noUp: true }).w, 1200);
  // Jeden wymiar w trybie przycięcia nie przycina.
  assert.equal(dimensions(600, 400, { ...base, width: 300, fit: 'cover' }).crop, false);
});

test('wymiary: dopasowanie orientacji pola do zdjęcia', () => {
  const portraitBox = { ...base, mode: 'cm', width: 10, height: 15, fit: 'cover' };
  const landscape = dimensions(3000, 2000, { ...portraitBox, autoOrient: true });
  assert.ok(landscape.w > landscape.h);
  const without = dimensions(3000, 2000, portraitBox);
  assert.ok(without.w < without.h);
  const portrait = dimensions(2000, 3000, { ...portraitBox, autoOrient: true });
  assert.ok(portrait.w < portrait.h);
});

test('wymiary: ramka w mm zmniejsza wnętrze i jest walidowana', () => {
  const t = dimensions(1000, 1000, { ...base, width: 1000, height: 1000, dpi: 254, border: 10 });
  assert.deepEqual([t.border, t.innerW, t.innerH], [100, 800, 800]);
  assert.throws(() => dimensions(100, 100, { ...base, width: 100, height: 100, dpi: 254, border: 5 }), /za szeroka/);
});

test('ustawienia dodatkowe: domyślne wartości i walidacja', () => {
  assert.deepEqual(extras({}), { position: 'centre', maxKB: 0, border: 0, borderColor: '#ffffff', wmText: '', wmPos: 'southeast', wmOpacity: 70, wmSize: 4 });
  assert.equal(extras({ maxKB: '250' }).maxKB, 250);
  for (const bad of [{ position: 'x' }, { maxKB: 'abc' }, { border: -1 }, { borderColor: '#fff' }, { wmSize: 0 }]) assert.throws(() => extras(bad));
});

test('wycinek przycięcia według punktu kadrowania', () => {
  assert.deepEqual(cropRect(200, 100, 50, 100, 'centre'), { sx: 75, sy: 0, cw: 50, ch: 100 });
  assert.equal(cropRect(200, 100, 50, 100, 'west').sx, 0);
  assert.equal(cropRect(200, 100, 50, 100, 'east').sx, 150);
  assert.equal(cropRect(100, 200, 100, 50, 'north').sy, 0);
  assert.equal(cropRect(100, 200, 100, 50, 'south').sy, 150);
});

test('szablon nazwy pliku i bezpieczne nazwy', () => {
  const vars = { name: 'wakacje', w: 1080, h: 720, dpi: 300, n: 7, fmt: 'jpeg' };
  assert.equal(formatName('{name}-{w}x{h}-{dpi}dpi', vars), 'wakacje-1080x720-300dpi.jpg');
  assert.equal(formatName('{n}_{name}', vars), '007_wakacje.jpg');
  assert.equal(formatName('{name}', { ...vars, fmt: 'tiff' }), 'wakacje.tif');
  assert.equal(formatName('a/b:c*{nieznany}', vars), 'a_b_c_{nieznany}.jpg');
  assert.equal(formatName('', vars), 'wakacje.jpg');
  assert.equal(sanitizeName('CON'), 'obraz-CON');
  assert.equal(sanitizeName('...'), 'obraz');
  assert.equal(sanitizeName('nazwa. '), 'nazwa');
});

// Minimalny czytnik ZIP do sprawdzenia nagłówków, CRC i katalogu centralnego.
function readZip(buffer) {
  const end = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(end), 0x06054b50);
  const count = buffer.readUInt16LE(end + 10), cdOffset = buffer.readUInt32LE(end + 16);
  const entries = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(buffer.readUInt32LE(p), 0x02014b50);
    const crc = buffer.readUInt32LE(p + 16), size = buffer.readUInt32LE(p + 20), nameLength = buffer.readUInt16LE(p + 28), local = buffer.readUInt32LE(p + 42);
    const name = buffer.subarray(p + 46, p + 46 + nameLength).toString('utf8');
    assert.equal(buffer.readUInt32LE(local), 0x04034b50);
    const data = buffer.subarray(local + 30 + buffer.readUInt16LE(local + 26), local + 30 + buffer.readUInt16LE(local + 26) + size);
    assert.equal(zlib.crc32(data), crc);
    entries.push({ name, data: data.toString() });
    p += 46 + nameLength;
  }
  return entries;
}

test('ZIP: poprawna struktura, CRC, polskie nazwy, podkatalogi i unikalne nazwy', () => {
  const zip = createZip(), parts = [];
  const enc = new TextEncoder();
  parts.push(...zip.add('zdjęcie.jpg', enc.encode('pierwszy')));
  parts.push(...zip.add('Zdjęcie.JPG', enc.encode('drugi')));
  parts.push(...zip.add('podkatalog/zdjęcie.jpg', enc.encode('trzeci')));
  parts.push(...zip.add('../ucieczka.jpg', enc.encode('czwarty')));
  parts.push(...zip.finish());
  const entries = readZip(Buffer.concat(parts.map(p => Buffer.from(p))));
  assert.deepEqual(entries.map(e => e.name), ['zdjęcie.jpg', 'Zdjęcie-2.JPG', 'podkatalog/zdjęcie.jpg', 'ucieczka.jpg']);
  assert.deepEqual(entries.map(e => e.data), ['pierwszy', 'drugi', 'trzeci', 'czwarty']);
  assert.throws(() => zip.add('x.jpg', new Uint8Array(1)), /zamknięte/);
});

test('ZIP: CRC w JavaScript zgadza się z zlib', () => {
  const data = new Uint8Array(100000).map((_, i) => (i * 31) & 255);
  assert.equal(crc32(data), zlib.crc32(data));
});
