(function(root) {
  const MAX_SIDE = 20000, MAX_PIXELS = 80000000;
  const POSITIONS = ['centre', 'attention', 'north', 'south', 'west', 'east'];
  const WATERMARK_POSITIONS = ['southeast', 'southwest', 'northeast', 'northwest', 'centre'];

  function number(value, fallback = 0) {
    if (value === '' || value === undefined || value === null) return fallback;
    return Number(value);
  }

  // Ustawienia dodatkowe wspólne dla Sharp (EXE) i Canvas (PWA).
  function extras(s) {
    const position = s.position || 'centre';
    if (!POSITIONS.includes(position)) throw new Error('Nieprawidłowy punkt kadrowania.');
    const maxKB = number(s.maxKB);
    if (!Number.isFinite(maxKB) || maxKB < 0 || maxKB > 100000) throw new Error('Limit rozmiaru pliku musi mieścić się w zakresie 0–100 000 KB.');
    const border = number(s.border);
    if (!Number.isFinite(border) || border < 0 || border > 50) throw new Error('Ramka musi mieścić się w zakresie 0–50 mm.');
    const borderColor = s.borderColor || '#ffffff';
    if (!/^#[0-9a-f]{6}$/i.test(borderColor)) throw new Error('Nieprawidłowy kolor ramki.');
    const wmText = String(s.wmText || '').trim();
    if (wmText.length > 100) throw new Error('Znak wodny może mieć maksymalnie 100 znaków.');
    const wmPos = s.wmPos || 'southeast';
    if (!WATERMARK_POSITIONS.includes(wmPos)) throw new Error('Nieprawidłowe położenie znaku wodnego.');
    const wmOpacity = number(s.wmOpacity, 70), wmSize = number(s.wmSize, 4);
    if (!Number.isFinite(wmOpacity) || wmOpacity < 10 || wmOpacity > 100) throw new Error('Krycie znaku wodnego musi mieścić się w zakresie 10–100%.');
    if (!Number.isFinite(wmSize) || wmSize < 1 || wmSize > 20) throw new Error('Wielkość znaku wodnego musi mieścić się w zakresie 1–20%.');
    return { position, maxKB: Math.round(maxKB), border, borderColor, wmText, wmPos, wmOpacity, wmSize };
  }

  function dimensions(w, h, s) {
    const mode = s.mode || 'px';
    const dpi = Number(s.dpi);
    if (!Number.isInteger(dpi) || dpi < 1 || dpi > 2400) throw new Error('DPI musi być liczbą całkowitą od 1 do 2400.');
    if (!['px', 'cm', 'in', 'pct'].includes(mode)) throw new Error('Nieprawidłowa jednostka.');
    const convert = mode === 'cm' ? dpi / 2.54 : mode === 'in' ? dpi : 1;
    const width = mode === 'pct' ? 0 : Number(s.width || 0), height = mode === 'pct' ? 0 : Number(s.height || 0);
    if (![width, height].every(n => Number.isFinite(n) && n >= 0)) throw new Error('Wymiary muszą być dodatnimi liczbami.');
    let tw = width ? Math.max(1, Math.round(width * convert)) : 0;
    let th = height ? Math.max(1, Math.round(height * convert)) : 0;
    const fit = s.fit || 'contain';
    if (!['contain', 'pad', 'cover', 'stretch'].includes(fit)) throw new Error('Nieprawidłowy sposób dopasowania.');
    // Pole pionowe dla zdjęcia poziomego (i odwrotnie) obracamy, żeby odbitka 10×15 nie ucinała połowy kadru.
    if (s.autoOrient && tw && th && w !== h && tw !== th && (tw > th) !== (w > h)) [tw, th] = [th, tw];
    const both = Boolean(tw && th);
    if (mode === 'pct') {
      const pct = Number(s.percent);
      if (!Number.isFinite(pct) || pct < 1 || pct > 200) throw new Error('Skala musi mieścić się w zakresie 1–200%.');
      tw = Math.max(1, Math.round(w * pct / 100)); th = Math.max(1, Math.round(h * pct / 100));
    } else if (!tw && !th) { tw = w; th = h; }
    else if (!tw) tw = Math.max(1, Math.round(w * th / h));
    else if (!th) th = Math.max(1, Math.round(h * tw / w));
    else if (fit === 'contain') {
      const ratio = Math.min(tw / w, th / h);
      tw = Math.max(1, Math.round(w * ratio)); th = Math.max(1, Math.round(h * ratio));
    }
    if (s.noUp && mode !== 'pct') {
      const ratio = Math.min(1, w / tw, h / th);
      tw = Math.max(1, Math.round(tw * ratio)); th = Math.max(1, Math.round(th * ratio));
    }
    if (tw > MAX_SIDE || th > MAX_SIDE || tw * th > MAX_PIXELS) throw new Error('Wynik jest za duży: maksymalnie 20 000 px na bok i 80 megapikseli.');
    const crop = mode !== 'pct' && both && fit === 'cover';
    const pad = mode !== 'pct' && both && fit === 'pad';
    const stretch = mode !== 'pct' && both && fit === 'stretch';
    // Ramka jest liczona w milimetrach druku i mieści się w docelowym polu.
    const border = Math.round(number(s.border) / 25.4 * dpi);
    const innerW = tw - 2 * border, innerH = th - 2 * border;
    if (innerW < 1 || innerH < 1) throw new Error('Ramka jest za szeroka dla tego rozmiaru.');
    return { w: tw, h: th, crop, pad, stretch, border, innerW, innerH };
  }

  // Wycinek źródła dla przycięcia (Canvas). Sharp liczy to samo przez fit: 'cover'.
  function cropRect(w, h, tw, th, position = 'centre', focus) {
    const scale = Math.max(tw / w, th / h);
    const cw = Math.max(1, Math.min(w, Math.round(tw / scale))), ch = Math.max(1, Math.min(h, Math.round(th / scale)));
    let sx = Math.round((w - cw) / 2), sy = Math.round((h - ch) / 2);
    if (position === 'north') sy = 0;
    if (position === 'south') sy = h - ch;
    if (position === 'west') sx = 0;
    if (position === 'east') sx = w - cw;
    if (focus && [focus.x,focus.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
      sx = Math.round((w - cw) * focus.x);
      sy = Math.round((h - ch) * focus.y);
    }
    return { sx, sy, cw, ch };
  }

  function sanitizeName(name) {
    let clean = String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(0, 180).trim();
    if (!clean || /^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(clean)) clean = `obraz${clean ? '-' + clean : ''}`;
    return clean;
  }

  // Szablon nazwy: {name} {w} {h} {dpi} {n} {fmt}
  function formatName(template, vars) {
    const ext = vars.fmt === 'jpeg' ? 'jpg' : vars.fmt === 'tiff' ? 'tif' : vars.fmt;
    const values = { ...vars, fmt: ext, n: String(vars.n || 1).padStart(3, '0') };
    const base = String(template || '{name}').replace(/\{(\w+)\}/g, (match, key) => values[key] === undefined ? match : String(values[key]));
    return `${sanitizeName(base)}.${ext}`;
  }

  function checkFormat(format, target) {
    if (format === 'webp' && Math.max(target.w, target.h) > 16383)
      throw new Error('WebP obsługuje maksymalnie 16 383 px na bok. Zmniejsz obraz lub wybierz PNG.');
  }

  async function encode(build, quality, maxKB, lossy, size) {
    const first = await build(quality);
    const limit = maxKB * 1024;
    if (!lossy || !limit || size(first) <= limit)
      return { result:first, usedQuality:lossy ? quality : null, overLimit:false };
    let lo = 40, hi = quality - 1, best, smallest = first;
    while (lo <= hi) {
      const q = Math.floor((lo + hi) / 2);
      const result = await build(q);
      if (q === 40) smallest = result;
      if (size(result) <= limit) {
        best = {result, usedQuality:q, overLimit:false};
        lo = q + 1;
      } else hi = q - 1;
    }
    return best || {result:smallest, usedQuality:40, overLimit:true};
  }

  const api = { checkFormat, encode, dimensions, extras, cropRect, formatName, sanitizeName, POSITIONS, WATERMARK_POSITIONS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.imageMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
