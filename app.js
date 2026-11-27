(function(){
  const $ = id => document.getElementById(id);
  const tr = window.i18n.t;
  const M = window.imageMath;
  const desktop = window.desktop;
  let notice = null;
  function showNotice(text, values = {}, extra = []) {
    notice = { text, values, extra };
    $('folderInfo').textContent = [tr(text, values), ...extra.map(([t, v]) => tr(t, v))].join(' ');
  }
  function errorMessage(error) { return String(error && error.message || error).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, ''); }
  function read(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch {} }

  const PRESETS = [
    ['Facebook post 1200×630',1200,630],
    ['Instagram kwadrat 1080×1080',1080,1080],
    ['Instagram pion 1080×1350',1080,1350],
    ['Story / TikTok 1080×1920',1080,1920],
    ['YouTube miniatura 1280×720',1280,720],
    ['Full HD 1920×1080',1920,1080],
    ['Kwadrat 2000×2000',2000,2000],
    ['Strona WWW, szerokość 1600',1600,0],
    ['Mała, szerokość 800',800,0]
  ];
  const PRINT = [['9×13 cm',9,13],['10×15 cm',10,15],['13×18 cm',13,18],['15×21 cm',15,21],['20×30 cm',20,30],['A5 14,8×21 cm',14.8,21],['A4 21×29,7 cm',21,29.7]];
  const FIELDS = ['w','h','fit','position','autoOrient','noUp','pct','dpi','fmt','q','maxKB','border','borderColor','wmText','wmPos','wmOpacity','wmSize','keepMeta'];
  const DEFAULT_TEMPLATE = desktop ? '{name}-{w}x{h}-{dpi}dpi' : '{name}-{w}x{h}';
  const LOSSY = ['jpeg','webp','avif'];

  const items = [];
  let mode = 'px', runId = 0, running = false, waiting = false, stopRequested = false;
  let exporting = false, exportCancel = false, exportProgress = null, runStats = { start: 0, done: 0 };

  // ---------- Wersja przeglądarkowa vs EXE ----------
  $('saveFolder').hidden = !desktop;
  $('sendTo').hidden = !desktop;
  if(!desktop) {
    document.querySelectorAll('.desktop-only').forEach(option => option.remove());
    $('dpiHint').textContent = 'Zapis DPI w metadanych jest dostępny w aplikacji EXE. W przeglądarce DPI służy jedynie do przeliczenia wymiarów.';
    $('metaHint').textContent = 'W przeglądarce metadane są zawsze usuwane.';
    $('keepMeta').disabled = true;
    $('positionHint').hidden = false;
  }
  $('nameTpl').value = read('resize-name-template', DEFAULT_TEMPLATE);

  // ---------- Presety ----------
  function chip(label, onClick, container) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label; b.onclick = onClick;
    container.appendChild(b); return b;
  }
  PRESETS.forEach(([label,w,h]) => chip(label, () => { setMode('px'); $('w').value = w || ''; $('h').value = h || ''; changed(); }, $('presets')));
  PRINT.forEach(([label,w,h]) => chip(label, () => {
    setMode('cm'); $('w').value = w; $('h').value = h; $('fit').value = 'cover'; $('autoOrient').checked = true;
    if(!(+$('dpi').value >= 1)) $('dpi').value = 300;
    changed();
  }, $('printPresets')));

  function fieldValue(id) { const el = $(id); return el.type === 'checkbox' ? el.checked : el.value; }
  function setField(id, value) { const el = $(id); if(el.type === 'checkbox') el.checked = Boolean(value); else el.value = value; }
  function loadPresets() { try { const list = JSON.parse(read('resize-presets', '[]')); return Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string' && p.values) : []; } catch { return []; } }
  function storePresets(list) { write('resize-presets', JSON.stringify(list)); }
  function renderCustomPresets() {
    const box = $('customPresets'); box.textContent = '';
    const list = loadPresets();
    if(!list.length) { const e = document.createElement('span'); e.className = 'hint'; e.textContent = tr('Brak zapisanych presetów.'); box.appendChild(e); return; }
    for(const preset of list) {
      const group = document.createElement('span'); group.className = 'chip-group';
      chip(preset.name, () => applyPreset(preset), group);
      const del = chip('×', () => { storePresets(loadPresets().filter(p => p.name !== preset.name)); renderCustomPresets(); }, group);
      del.setAttribute('aria-label', tr('Usuń preset {name}', { name: preset.name })); del.title = del.getAttribute('aria-label');
      box.appendChild(group);
    }
  }
  function applyPreset(preset) {
    setMode(['px','cm','in','pct'].includes(preset.mode) ? preset.mode : 'px');
    for(const id of FIELDS) if(id in preset.values && !(id === 'keepMeta' && !desktop)) {
      if(id === 'fmt' && ![...$('fmt').options].some(o => o.value === preset.values.fmt)) continue;
      setField(id, preset.values[id]);
    }
    $('pctVal').textContent = $('pct').value; $('qVal').textContent = $('q').value;
    $('wmOpacityVal').textContent = $('wmOpacity').value; $('wmSizeVal').textContent = $('wmSize').value;
    changed();
  }
  $('savePreset').onclick = () => {
    const name = $('presetName').value.trim();
    if(!name) { $('presetName').focus(); return; }
    const values = {}; FIELDS.forEach(id => values[id] = fieldValue(id));
    const list = loadPresets().filter(p => p.name !== name);
    list.push({ name, mode, values }); storePresets(list.slice(-30));
    $('presetName').value = ''; renderCustomPresets();
  };
  $('presetName').onkeydown = e => { if(e.key === 'Enter') { e.preventDefault(); $('savePreset').click(); } };

  // ---------- Ustawienia ----------
  function setMode(m){
    const dpi = +$('dpi').value;
    const oldFactor = mode==='cm' ? 2.54 / dpi : mode==='in' ? 1 / dpi : 1;
    const newFactor = m==='cm' ? 2.54 / dpi : m==='in' ? 1 / dpi : 1;
    if(mode !== m && mode !== 'pct' && m !== 'pct' && Number.isFinite(oldFactor) && Number.isFinite(newFactor)) {
      ['w','h'].forEach(id => { if($(id).value) $(id).value = +(Number($(id).value) / oldFactor * newFactor).toFixed(4); });
    }
    mode = m;
    [['modePx','px'],['modeCm','cm'],['modeIn','in'],['modePct','pct']].forEach(([id,value]) => $(id).setAttribute('aria-pressed', m===value));
    $('pxBox').hidden = m==='pct';
    $('pctBox').hidden = m!=='pct';
    const unit = m==='cm' ? 'cm' : m==='in' ? tr('cale') : 'px';
    $('wLabel').textContent = tr('Szerokość ({unit})',{unit});
    $('hLabel').textContent = tr('Wysokość ({unit})',{unit});
    updateHints();
  }
  [['modePx','px'],['modeCm','cm'],['modeIn','in'],['modePct','pct']].forEach(([id,m]) => $(id).onclick = () => { setMode(m); changed(); });
  [['pct','pctVal'],['q','qVal'],['wmOpacity','wmOpacityVal'],['wmSize','wmSizeVal']].forEach(([id,label]) => $(id).addEventListener('input', e => { $(label).textContent = e.target.value; }));
  ['w','h','fit','position','autoOrient','noUp','fmt','dpi','maxKB','border','borderColor','wmText','wmPos','wmOpacity','wmSize','keepMeta','pct','q']
    .forEach(id => $(id).addEventListener('input', () => { updateHints(); rerunSoon(); }));
  $('nameTpl').addEventListener('input', () => { write('resize-name-template', $('nameTpl').value); touchAll(); render(); });
  function changed(){ updateHints(); rerunSoon(); }

  function currentFormat() { return $('fmt').value.replace('image/',''); }
  function updateHints(){
    const f = currentFormat();
    $('qBox').style.opacity = f==='png' || f==='tiff' ? .4 : 1;
    $('maxBox').hidden = f==='png' || f==='tiff';
    $('positionBox').hidden = mode==='pct' || $('fit').value!=='cover';
    const dpi = +$('dpi').value;
    if(!Number.isInteger(dpi) || dpi < 1 || dpi > 2400) { $('sizeHint').textContent = tr('DPI musi być liczbą całkowitą od 1 do 2400.'); return; }
    const factor = mode==='cm' ? dpi / 2.54 : mode==='in' ? dpi : 1;
    const parts = [];
    if(mode==='cm'||mode==='in') parts.push(tr('Pole docelowe: {w} × {h} px. Dopasowanie i zakaz powiększania mogą zmniejszyć wynik.',{w:$('w').value ? Math.round(+$('w').value*factor) : 'auto',h:$('h').value ? Math.round(+$('h').value*factor) : 'auto'}));
    if(+$('border').value > 0) parts.push(tr('Ramka: {px} px z każdej strony.',{px:Math.round(+$('border').value/25.4*dpi)}));
    $('sizeHint').textContent = parts.join(' ');
  }

  function settings(){
    return { mode, width:$('w').value, height:$('h').value, dpi:+$('dpi').value, percent:+$('pct').value, noUp:$('noUp').checked,
      fit:$('fit').value, autoOrient:$('autoOrient').checked, position:$('position').value, format:currentFormat().replace('jpg','jpeg'),
      quality:+$('q').value, maxKB:$('maxKB').value, border:$('border').value, borderColor:$('borderColor').value,
      wmText:$('wmText').value, wmPos:$('wmPos').value, wmOpacity:+$('wmOpacity').value, wmSize:+$('wmSize').value,
      keepMetadata: Boolean(desktop) && $('keepMeta').checked };
  }

  // ---------- Pliki ----------
  const drop = $('drop'), input = $('file');
  drop.onclick = ()=> input.click();
  drop.onkeydown = e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); input.click(); } };
  input.onchange = ()=>{ addFiles(input.files); input.value=''; };
  $('directory').onchange = ()=>{
    const all = Array.from($('directory').files);
    addFiles($('recursive').checked ? all : all.filter(f => f.webkitRelativePath.split('/').length===2));
    $('directory').value='';
  };
  $('folder').onclick = async ()=>{
    if(!desktop) { $('directory').click(); return; }
    $('folder').disabled = true;
    try {
      const result = await desktop.chooseFolder($('recursive').checked, window.i18n.language);
      if(!result) return;
      const extra = [];
      if(result.skipped) extra.push(['Pominięto niedostępne podkatalogi: {count}.',{count:result.skipped}]);
      if(result.truncated) extra.push(['Wczytano tylko pierwsze {count} plików.',{count:result.files.length}]);
      showNotice('{folder} — znaleziono {count} obrazów.',{folder:result.folder,count:result.files.length},extra);
      addDesktopFiles(result.files);
    } catch(error) { showNotice(errorMessage(error)); }
    finally { $('folder').disabled=false; }
  };
  ['dragenter','dragover'].forEach(ev=> drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev=> drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e=> addFiles(e.dataTransfer.files));
  window.addEventListener('dragover', e=> e.preventDefault());
  window.addEventListener('drop', e=>{ if(!drop.contains(e.target)){ e.preventDefault(); addFiles(e.dataTransfer.files); } });

  function addItems(list) {
    for(const it of list) { it.status = 'pending'; touch(it); items.push(it); }
    if(!list.length) return;
    stopRequested = false; touchAll(); render(); start();
  }
  function addFiles(fl){
    const files = Array.from(fl).filter(f => f.type !== 'image/svg+xml' && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)$/i.test(f.name)));
    addItems(files.map(f => ({ file:f, name:f.name, relative: f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') : '', url:URL.createObjectURL(f) })));
  }
  function addDesktopFiles(files) { addItems(files.map(file => ({ id:file.id, name:file.name, relative:file.relative }))); }
  if(desktop) {
    desktop.onOpenFiles(files => { showNotice('Otwarto {count} plików z Eksploratora.',{count:files.length}); addDesktopFiles(files); });
    desktop.takeOpenedFiles().then(files => { if(files.length) { showNotice('Otwarto {count} plików z Eksploratora.',{count:files.length}); addDesktopFiles(files); } }).catch(()=>{});
    $('sendTo').onclick = async () => {
      try { await desktop.installSendTo(); $('sendToInfo').textContent = tr('Dodano skrót. W Eksploratorze kliknij zdjęcia lub folder prawym przyciskiem i wybierz „Wyślij do” → Resize Obrazy.'); }
      catch(error) { $('sendToInfo').textContent = tr(errorMessage(error)); }
    };
  }

  $('clear').onclick = ()=>{ ++runId; items.forEach(release); items.length = 0; render(); };
  function release(it){
    it.removed = true;
    if(it.id && desktop) desktop.forgetImages([it.id]).catch(()=>{});
    for(const key of ['url','outUrl','thumbUrl']) if(it[key]) URL.revokeObjectURL(it[key]);
  }

  // ---------- Kolejka przetwarzania ----------
  function touch(it) { it.version = (it.version || 0) + 1; }
  function touchAll() { items.forEach(touch); }
  function markAll() { items.forEach(it => { if(!it.removed) { it.status = 'pending'; touch(it); } }); }
  function rerunAll() { waiting = false; ++runId; stopRequested = false; markAll(); render(); start(); }
  let debounce;
  function rerunSoon() { ++runId; waiting = true; stopRequested = false; markAll(); render(); clearTimeout(debounce); debounce = setTimeout(rerunAll, 250); }

  async function start() {
    if(running || waiting) return;
    running = true; runStats = { start: performance.now(), done: 0 };
    try {
      let id;
      do {
        id = runId;
        const options = settings();
        const workers = desktop ? 2 : 1;
        await Promise.all(Array.from({ length: workers }, () => worker(id, options)));
      } while(id !== runId && !stopRequested && !waiting);
    } finally {
      running = false;
      if(stopRequested) items.forEach(it => { if(it.status === 'pending') { it.status = 'stopped'; touch(it); } });
      render();
    }
  }
  async function worker(id, options) {
    while(id === runId && !stopRequested) {
      const it = items.find(x => !x.removed && x.status === 'pending' && x.claim !== id);
      if(!it) return;
      it.claim = id;
      await processItem(it, options, id);
      runStats.done++; scheduleRender();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  function stop() { stopRequested = true; render(); }
  $('resume').onclick = () => { items.forEach(it => { if(it.status === 'stopped') { it.status = 'pending'; touch(it); } }); stopRequested = false; render(); start(); };
  $('cancel').onclick = () => { if(exporting) { exportCancel = true; $('cancel').disabled = true; } else stop(); };

  function isBmp(bytes) { return bytes.length > 2 && bytes[0] === 0x42 && bytes[1] === 0x4D; }
  async function decodeBmp(bytes) {
    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const png = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Nie udało się odczytać BMP.')), 'image/png'));
      return new Uint8Array(await png.arrayBuffer());
    } finally { bitmap.close(); }
  }

  function setResult(it, r) {
    for(const key of ['outUrl','thumbUrl']) if(it[key]) URL.revokeObjectURL(it[key]);
    Object.assign(it, { blob: r.blob, outUrl: URL.createObjectURL(r.blob), thumbUrl: URL.createObjectURL(r.thumb),
      w: r.w, h: r.h, outW: r.outW, outH: r.outH, dpi: r.dpi, format: r.format, quality: r.quality, overLimit: r.overLimit, animated: r.animated,
      status: 'ok', error: '' });
  }

  async function processItem(it, options, generation){
    const stale = () => generation !== runId || it.removed;
    try {
      if(desktop) {
        let result;
        if(it.id) {
          result = await desktop.resizeFile(it.id, options);
          if(result.needsDecode) {
            const bytes = await desktop.readImage(it.id); it.sourceSize = bytes.byteLength;
            result = await desktop.resize(await decodeBmp(bytes), options);
          } else it.sourceSize = result.sourceSize;
        } else {
          let bytes = new Uint8Array(await it.file.arrayBuffer()); it.sourceSize = bytes.byteLength;
          if(isBmp(bytes)) bytes = await decodeBmp(bytes);
          result = await desktop.resize(bytes, options);
        }
        if(stale()) return;
        setResult(it, { blob: new Blob([result.data], {type:`image/${result.format}`}), thumb: new Blob([result.thumb], {type:'image/webp'}),
          w: result.sourceWidth, h: result.sourceHeight, outW: result.width, outH: result.height, dpi: result.dpi, format: result.format,
          quality: result.quality, overLimit: result.overLimit, animated: result.animated });
        return;
      }
      const r = await processInBrowser(it, options);
      if(stale()) return;
      setResult(it, r);
    } catch(err) {
      if(stale()) return;
      it.status = 'error'; it.error = err && err.message ? errorMessage(err) : 'Nie udało się wczytać obrazu.';
    } finally { touch(it); }
  }

  // ---------- Canvas (PWA) ----------
  function drawScaled(ctx, src, sx, sy, sw, sh, dx, dy, dw, dh) {
    // Stopniowe zmniejszanie o połowę daje ostrzejszy wynik niż jedno skalowanie.
    let cur = src, cx = sx, cy = sy, cw = sw, chh = sh;
    while(cw / 2 >= dw && chh / 2 >= dh) {
      const nw = Math.floor(cw / 2), nh = Math.floor(chh / 2);
      const c = document.createElement('canvas'); c.width = nw; c.height = nh;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(cur, cx, cy, cw, chh, 0, 0, nw, nh);
      cur = c; cx = 0; cy = 0; cw = nw; chh = nh;
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, cx, cy, cw, chh, dx, dy, dw, dh);
  }
  function drawWatermark(ctx, tg, x) {
    if(!x.wmText) return;
    const size = Math.max(8, Math.round(tg.w * x.wmSize / 100));
    const pad = tg.border + Math.round(size * 0.6);
    const anchor = x.wmPos.endsWith('east') ? 'right' : x.wmPos.endsWith('west') ? 'left' : 'center';
    const left = anchor === 'right' ? tg.w - pad : anchor === 'left' ? pad : tg.w / 2;
    const top = x.wmPos.startsWith('north') ? pad + size * 0.8 : x.wmPos.startsWith('south') ? tg.h - pad : tg.h / 2 + size * 0.35;
    ctx.save();
    ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`; ctx.textAlign = anchor; ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = x.wmOpacity / 100; ctx.lineWidth = Math.max(1, size * 0.06); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(x.wmText, left, top);
    ctx.fillStyle = '#ffffff'; ctx.fillText(x.wmText, left, top);
    ctx.restore();
  }
  function outType(it){
    const f = $('fmt').value;
    if(f !== 'same') return f;
    return ['image/jpeg','image/png','image/webp'].includes(it.file.type) ? it.file.type : 'image/png';
  }
  const toBlob = (canvas, type, q) => new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('Przeglądarka nie zapisała pliku')), type, q / 100));

  async function processInBrowser(it, options) {
    let bitmap;
    try { bitmap = await createImageBitmap(it.file, { imageOrientation: 'from-image' }); }
    catch(_) { bitmap = await createImageBitmap(it.file); }
    try {
      // Bitmapa jest zwalniana po każdym przebiegu, żeby duże kolekcje nie zajmowały gigabajtów RAM.
      const w = bitmap.width, h = bitmap.height;
      const tg = M.dimensions(w, h, options), x = M.extras(options);
      const type = outType(it);
      const out = document.createElement('canvas'); out.width = tg.w; out.height = tg.h;
      const ctx = out.getContext('2d');
      if(type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, tg.w, tg.h); }
      if(tg.border) { ctx.fillStyle = x.borderColor; ctx.fillRect(0, 0, tg.w, tg.h); }
      const bx = tg.border, by = tg.border, iw = tg.innerW, ih = tg.innerH;
      if(tg.crop) {
        const r = M.cropRect(w, h, iw, ih, x.position === 'attention' ? 'centre' : x.position);
        drawScaled(ctx, bitmap, r.sx, r.sy, r.cw, r.ch, bx, by, iw, ih);
      } else if(!tg.border || tg.stretch) {
        drawScaled(ctx, bitmap, 0, 0, w, h, bx, by, iw, ih);
      } else {
        const s = Math.min(iw / w, ih / h), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
        drawScaled(ctx, bitmap, 0, 0, w, h, bx + Math.round((iw - dw) / 2), by + Math.round((ih - dh) / 2), dw, dh);
      }
      drawWatermark(ctx, tg, x);
      const quality = +options.quality;
      let blob = await toBlob(out, type, quality), used = type === 'image/png' ? null : quality, overLimit = false;
      const limit = x.maxKB * 1024;
      if(limit && type !== 'image/png' && blob.size > limit) {
        let lo = 40, hi = quality - 1, best = null;
        while(lo <= hi) {
          const mid = Math.floor((lo + hi) / 2), attempt = await toBlob(out, type, mid);
          if(attempt.size <= limit) { best = { attempt, q: mid }; lo = mid + 1; } else hi = mid - 1;
        }
        if(best) { blob = best.attempt; used = best.q; }
        else { blob = await toBlob(out, type, 40); used = 40; overLimit = true; }
      }
      const thumbCanvas = document.createElement('canvas'); thumbCanvas.width = 112; thumbCanvas.height = 112;
      const t = M.cropRect(tg.w, tg.h, 112, 112);
      drawScaled(thumbCanvas.getContext('2d'), out, t.sx, t.sy, t.cw, t.ch, 0, 0, 112, 112);
      const thumb = await toBlob(thumbCanvas, 'image/webp', 70);
      const format = blob.type.replace('image/', '') || 'png';
      return { blob, thumb, w, h, outW: tg.w, outH: tg.h, dpi: options.dpi, format, quality: format === 'png' ? null : used, overLimit, animated: false };
    } finally { bitmap.close(); }
  }

  // ---------- Lista (aktualizowana przyrostowo) ----------
  const fmtSize = b => b>=1048576 ? (b/1048576).toFixed(2)+' MB' : Math.max(1,Math.round(b/1024))+' KB';
  function outputName(it, index) {
    return M.formatName($('nameTpl').value || DEFAULT_TEMPLATE, { name: it.name.replace(/\.[^.]+$/, ''), w: it.outW, h: it.outH, dpi: it.dpi, n: index + 1, fmt: it.format });
  }
  function subdirOf(it) {
    if(!$('keepFolders').checked || !it.relative) return '';
    return it.relative.split(/[\\/]/).slice(0, -1).map(M.sanitizeName).join('/');
  }
  let frame = 0;
  function scheduleRender() { if(!frame) frame = requestAnimationFrame(() => { frame = 0; render(); }); }

  function buildRow(it) {
    const row = document.createElement('div'); row.className = 'item';
    const thumb = document.createElement('button'); thumb.type = 'button'; thumb.className = 'thumb';
    const img = document.createElement('img'); img.alt = ''; thumb.appendChild(img);
    thumb.onclick = () => openPreview(it);
    const meta = document.createElement('div'); meta.className = 'meta';
    const name = document.createElement('div'); name.className = 'name';
    const info = document.createElement('div'); info.className = 'info';
    meta.append(name, info);
    const act = document.createElement('div'); act.className = 'act';
    const link = document.createElement('a');
    const remove = document.createElement('button'); remove.type = 'button';
    remove.onclick = () => { release(it); items.splice(items.indexOf(it), 1); touchAll(); render(); };
    act.append(link, remove);
    row.append(thumb, meta, act);
    it.row = row; it.refs = { thumb, img, name, info, link, remove };
  }
  function updateRow(it, index) {
    const r = it.refs;
    const src = it.thumbUrl || 'icons/icon-192.png';
    if(r.img.getAttribute('src') !== src) r.img.setAttribute('src', src);
    r.thumb.disabled = it.status !== 'ok';
    r.thumb.title = it.status === 'ok' ? tr('Porównaj przed i po') : '';
    r.thumb.setAttribute('aria-label', tr('Porównaj przed i po'));
    r.name.textContent = it.relative || it.name; r.name.title = it.relative || it.name;
    r.info.textContent = ''; r.info.className = 'info';
    if(it.status === 'ok') {
      const sourceSize = it.sourceSize || (it.file && it.file.size) || 0;
      const diff = it.blob.size - sourceSize, pct = sourceSize ? Math.round(Math.abs(diff) / sourceSize * 100) : 0;
      r.info.append(`${it.w}×${it.h} → ${it.outW}×${it.outH}  ·  ${fmtSize(sourceSize)} → ${fmtSize(it.blob.size)} `);
      if(desktop && it.dpi) r.info.append(` · ${it.dpi} DPI · ${(it.outW/it.dpi*2.54).toFixed(2)} × ${(it.outH/it.dpi*2.54).toFixed(2)} cm `);
      if(it.quality && +$('maxKB').value > 0) r.info.append(` · ${tr('jakość {q}',{q:it.quality})} `);
      if(it.animated) r.info.append(` · ${tr('pierwsza klatka')} `);
      const s = document.createElement('span'); s.className = diff<=0?'ok':'bad'; s.textContent = diff<=0 ? `(−${pct}%)` : `(+${pct}%)`; r.info.appendChild(s);
      if(it.overLimit) { const warn = document.createElement('span'); warn.className = 'warn'; warn.textContent = ` · ${tr('nie zmieszczono w limicie rozmiaru')}`; r.info.appendChild(warn); }
      r.link.hidden = false; r.link.href = it.outUrl; r.link.download = outputName(it, index); r.link.textContent = tr('Pobierz');
    } else {
      r.link.hidden = true; r.link.removeAttribute('href');
      if(it.status === 'error') { r.info.textContent = tr(it.error); r.info.className = 'info bad'; }
      else r.info.textContent = tr(it.status === 'stopped' ? 'Zatrzymano' : 'Przetwarzanie…');
    }
    r.remove.textContent = tr('Usuń'); r.remove.disabled = exporting;
  }

  let emptyNode = null;
  function render(){
    const list = $('list');
    if(!items.length) {
      if(!emptyNode) { emptyNode = document.createElement('div'); emptyNode.className = 'empty'; }
      emptyNode.textContent = tr('Dodaj pliki, a wyniki pojawią się tutaj.');
      if(list.firstChild !== emptyNode || list.children.length !== 1) list.replaceChildren(emptyNode);
    } else {
      items.forEach((it, i) => {
        if(!it.row) buildRow(it);
        if(it.rendered !== it.version) { updateRow(it, i); it.rendered = it.version; }
      });
      const kids = list.children;
      if(kids.length !== items.length || items.some((it, i) => kids[i] !== it.row)) list.replaceChildren(...items.map(it => it.row));
    }
    const done = items.filter(i => i.status === 'ok').length, failed = items.filter(i => i.status === 'error').length;
    const pending = items.filter(i => i.status === 'pending').length, stopped = items.filter(i => i.status === 'stopped').length;
    $('summary').textContent = items.length ? tr('{count} plik(ów), gotowych: {done}',{count:items.length,done}) : tr('Brak plików');
    $('clear').disabled = !items.length || exporting;
    $('zip').disabled = !done || pending > 0 || exporting;
    $('saveFolder').disabled = !done || pending > 0 || exporting;
    $('resume').hidden = !stopped || exporting;
    $('settingsFields').disabled = exporting;
    $('folder').disabled = exporting;
    if(!exporting) $('zip').textContent = tr('Pobierz wszystko (ZIP)');
    // Postęp przetwarzania lub eksportu.
    const box = $('progressBox');
    if(exporting && exportProgress) {
      box.hidden = false;
      $('progress').max = exportProgress.total; $('progress').value = exportProgress.done;
      $('progressText').textContent = tr('Zapisywanie {done} z {total}…', exportProgress);
      $('cancel').textContent = tr('Anuluj');
    } else if(pending && !waiting) {
      box.hidden = false;
      const total = done + failed + pending;
      $('progress').max = total; $('progress').value = done + failed;
      let text = tr('Przetworzono {done} z {total}', { done: done + failed, total });
      if(runStats.done > 0 && running) {
        const seconds = Math.round((performance.now() - runStats.start) / runStats.done * pending / 1000);
        text += ` · ${tr('pozostało ok. {time}', { time: seconds >= 90 ? `${Math.round(seconds / 60)} min` : `${Math.max(1, seconds)} s` })}`;
      }
      $('progressText').textContent = text;
      $('cancel').textContent = tr('Zatrzymaj'); $('cancel').disabled = stopRequested;
    } else box.hidden = true;
  }

  // ---------- Podgląd przed/po ----------
  let previewUrls = [];
  const bytesUrl = (bytes, type) => { const url = URL.createObjectURL(new Blob([bytes], type ? { type } : {})); previewUrls.push(url); return url; };
  async function beforeUrl(it) {
    if(!desktop) return it.url;
    if(it.file && !/tiff?$/i.test(it.file.type + it.name)) return it.url;
    try { return bytesUrl(await desktop.preview(it.id ? { id: it.id } : { bytes: new Uint8Array(await it.file.arrayBuffer()) }), 'image/webp'); }
    catch { return it.id ? bytesUrl(await desktop.readImage(it.id)) : it.url; }
  }
  async function afterUrl(it) {
    if(!desktop || it.format !== 'tiff') return it.outUrl;
    return bytesUrl(await desktop.preview({ bytes: new Uint8Array(await it.blob.arrayBuffer()) }), 'image/webp');
  }
  async function openPreview(it) {
    if(it.status !== 'ok') return;
    const dialog = $('previewDialog');
    $('previewTitle').textContent = it.relative || it.name;
    $('previewBeforeText').textContent = `${tr('Przed')}: ${it.w}×${it.h} · ${fmtSize(it.sourceSize || it.file.size)}`;
    $('previewAfterText').textContent = `${tr('Po')}: ${it.outW}×${it.outH} · ${fmtSize(it.blob.size)}`;
    $('previewBefore').removeAttribute('src'); $('previewAfter').removeAttribute('src');
    $('previewClose').textContent = tr('Zamknij');
    dialog.showModal();
    try {
      const [before, after] = await Promise.all([beforeUrl(it), afterUrl(it)]);
      if(dialog.open) { $('previewBefore').src = before; $('previewAfter').src = after; }
    } catch(error) { $('previewAfterText').textContent = tr(errorMessage(error)); }
  }
  $('previewClose').onclick = () => $('previewDialog').close();
  $('previewDialog').addEventListener('close', () => { previewUrls.forEach(url => URL.revokeObjectURL(url)); previewUrls = []; $('previewBefore').removeAttribute('src'); $('previewAfter').removeAttribute('src'); });

  // ---------- Eksport ----------
  function exportList() {
    return items.map((it, i) => ({ it, i })).filter(({ it }) => it.status === 'ok')
      .map(({ it, i }) => ({ name: outputName(it, i), dir: subdirOf(it), blob: it.blob }));
  }
  async function runExport(task) {
    exporting = true; exportCancel = false; exportProgress = null; $('cancel').disabled = false; touchAll(); render();
    try { await task(); }
    catch(error) { showNotice(errorMessage(error)); }
    finally { exporting = false; exportProgress = null; $('cancel').disabled = false; touchAll(); render(); }
  }
  const cancelled = () => Object.assign(new Error('Anulowano zapis.'), { cancelled: true });

  $('saveFolder').onclick = () => {
    const files = exportList();
    if(!files.length || exporting) return;
    runExport(async () => {
      const output = await desktop.chooseOutput(window.i18n.language);
      if(!output) return;
      let saved = 0; const errors = [];
      exportProgress = { done: 0, total: files.length }; render();
      for(const f of files) {
        if(exportCancel) { errors.push(tr('Anulowano zapis.')); break; }
        try { await desktop.saveImage(output.token, f.name, new Uint8Array(await f.blob.arrayBuffer()), f.dir); saved++; }
        catch(error) { errors.push(`${f.name}: ${tr(errorMessage(error))}`); }
        exportProgress.done++;
        showNotice('Zapisano {saved}/{total} plików do {folder}', { saved, total: files.length, folder: output.folder });
        render();
      }
      if(errors.length) $('folderInfo').textContent += ` · ${tr('Błędy: {errors}',{errors:errors.join('; ')})}`;
    });
  };

  $('zip').onclick = () => {
    const files = exportList();
    if(!files.length || exporting) return;
    const zipName = window.i18n.language === 'en' ? 'resized-images.zip' : 'zmniejszone-obrazy.zip';
    runExport(async () => {
      $('zip').textContent = tr('Pakowanie…');
      if(desktop) {
        const archive = await desktop.zipBegin(window.i18n.language, zipName);
        if(!archive) return;
        exportProgress = { done: 0, total: files.length }; render();
        try {
          for(const f of files) {
            if(exportCancel) throw cancelled();
            await desktop.zipAdd(archive.token, f.dir ? `${f.dir}/${f.name}` : f.name, new Uint8Array(await f.blob.arrayBuffer()));
            exportProgress.done++; render();
          }
          const file = await desktop.zipEnd(archive.token);
          showNotice('Zapisano archiwum {file}', { file });
        } catch(error) {
          await desktop.zipAbort(archive.token).catch(()=>{});
          if(error.cancelled) { showNotice('Anulowano zapis.'); return; }
          throw error;
        }
        return;
      }
      const archive = window.zip.createZip(), parts = [];
      exportProgress = { done: 0, total: files.length }; render();
      for(const f of files) {
        if(exportCancel) { showNotice('Anulowano zapis.'); return; }
        parts.push(...archive.add(f.dir ? `${f.dir}/${f.name}` : f.name, new Uint8Array(await f.blob.arrayBuffer())));
        exportProgress.done++; render();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      parts.push(...archive.finish());
      const url = URL.createObjectURL(new Blob(parts, { type: 'application/zip' }));
      const a = document.createElement('a'); a.href = url; a.download = zipName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  };

  window.i18n.init(() => {
    setMode(mode); renderCustomPresets(); touchAll(); render();
    if(notice) showNotice(notice.text, notice.values, notice.extra);
  });
  updateHints();

  // ---------- PWA ----------
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install').onclick = async ()=>{ if(!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('install').hidden = true; };
  window.addEventListener('appinstalled', ()=>{ $('install').hidden = true; });
  if('serviceWorker' in navigator && location.protocol.startsWith('http')){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
})();
