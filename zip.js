// Archiwum ZIP bez kompresji, budowane porcjami: add() i finish() zwracają fragmenty do zapisania.
// Ten sam kod tworzy ZIP w przeglądarce (Blob) i strumieniowo na dysk w aplikacji EXE.
(function(root) {
  const LIMIT_ERROR = 'Archiwum przekracza limit ZIP. Zapisz obrazy do folderu.';
  let table = null;
  function crc32js(u8) {
    if (!table) {
      table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
    }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = table[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function createZip({ crc32 = crc32js, date = new Date() } = {}) {
    const enc = new TextEncoder(), central = [], used = new Set();
    let offset = 0, count = 0, finished = false;
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();

    function uniqueName(name) {
      const clean = String(name).replace(/\\/g, '/').split('/').filter(part => part && part !== '.' && part !== '..').join('/');
      if (!clean) throw new Error('Nieprawidłowa nazwa pliku.');
      let candidate = clean, n = 1;
      while (used.has(candidate.toLocaleLowerCase())) candidate = clean.replace(/(\.[^./]+)?$/, ext => `-${++n}${ext || ''}`);
      used.add(candidate.toLocaleLowerCase());
      return candidate;
    }

    function add(name, data) {
      if (finished) throw new Error('Archiwum jest już zamknięte.');
      const unique = uniqueName(name);
      const nameB = enc.encode(unique), crc = crc32(data);
      if (nameB.length > 65535 || count + 1 > 65535 || offset + 30 + nameB.length + data.length > 0xFFFFFFFF) throw new Error(LIMIT_ERROR);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nameB.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nameB);
      offset += 30 + nameB.length + data.length; count++;
      return [new Uint8Array(lh.buffer), nameB, data];
    }

    function finish() {
      finished = true;
      let size = 0; central.forEach(part => size += part.byteLength);
      if (offset + size + 22 > 0xFFFFFFFF) throw new Error(LIMIT_ERROR);
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true);
      end.setUint32(12, size, true); end.setUint32(16, offset, true);
      return [...central, new Uint8Array(end.buffer)];
    }
    return { add, finish, get lastName() { return central.length ? new TextDecoder().decode(central[central.length-1]) : ''; }, get count() { return count; } };
  }

  const api = { createZip, crc32: crc32js, LIMIT_ERROR };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.zip = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
