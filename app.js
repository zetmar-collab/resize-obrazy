(function(){
  const $ = id => document.getElementById(id);
  const tr = window.i18n.t;
  const M = window.imageMath, B = window.batch;
  const desktop = window.desktop;
  let notice = null;
  function showNotice(text, values = {}, extra = []) {
    notice = { text, values, extra };
    $('folderInfo').textContent = [tr(text, values), ...extra.map(([t, v]) => tr(t, v))].join(' ');
  }
  function errorMessage(error) { return String(error && error.message || error).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, ''); }
  function read(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, value); return true; } catch { showNotice('Nie udało się zapisać ustawień.'); return false; } }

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
  const FIELDS = ['w','h','fit','position','autoOrient','noUp','pct','dpi','fmt','q','maxKB','border','borderColor','wmText','wmPos','wmOpacity','wmSize','keepMeta','author','camera'];
  const DEFAULT_TEMPLATE = desktop ? '{name}-{w}x{h}-{dpi}dpi' : '{name}-{w}x{h}';
  const LOSSY = ['jpeg','webp','avif'];

  const items = [];
  let mode = 'px', runId = 0, running = false, waiting = false, stopRequested = false;
  let exporting = false, exportCancel = false, exportProgress = null, runStats = { start: 0, done: 0 };

  // ---------- Wersja przeglądarkowa vs EXE ----------
  $('convertBar').hidden = !desktop;
  $('saveFolder').hidden = !desktop;
  $('sendTo').hidden = !desktop;
  if(desktop) {
    $('noUp').checked=false;
    $('fit').value='pad';
  } else {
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
  function useSize(w,h,print) {
    const size = B.preset(w,h,print);
    clearVariants(); setMode(size.mode);
    $('w').value = w; $('h').value = h || '';
    $('autoOrient').checked = size.autoOrient;
    $('fit').value = size.fit;
    $('position').value = 'centre';
    if (print) $('dpi').value = 300;
    changed();
  }
  PRESETS.forEach(([label,w,h]) => chip(label, () => useSize(w,h,false), $('presets')));
  PRINT.forEach(([label,w,h]) => chip(label, () => useSize(w,h,true), $('printPresets')));

  function fieldValue(id) { const el = $(id); return el.type === 'checkbox' ? el.checked : el.value; }
  function setField(id, value) { const el = $(id); if(el.type === 'checkbox') el.checked = Boolean(value); else el.value = value; }
  function loadPresets() { try { const list = JSON.parse(read('resize-presets', '[]')); return Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string' && p.values) : []; } catch { return []; } }
  function storePresets(list) { return write('resize-presets', JSON.stringify(list)); }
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
    clearVariants(); setMode(['px','cm','in','pct'].includes(preset.mode) ? preset.mode : 'px');
    for(const id of FIELDS) if($(id) && id in preset.values && !(id === 'keepMeta' && !desktop)) {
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
    const values = {}; FIELDS.forEach(id => { if($(id)) values[id] = fieldValue(id); });
    const list = loadPresets().filter(p => p.name !== name);
    list.push({ name, mode, values }); if (!storePresets(list.slice(-30))) return;
    $('presetName').value = ''; renderCustomPresets();
  };
  $('presetName').onkeydown = e => { if(e.key === 'Enter') { e.preventDefault(); $('savePreset').click(); } };

  // ---------- Ustawienia ----------
  let lastUnit = 'px';
  function setMode(m){
    const dpi = +$('dpi').value;
    const oldFactor = lastUnit==='cm' ? 2.54 / dpi : lastUnit==='in' ? 1 / dpi : 1;
    const newFactor = m==='cm' ? 2.54 / dpi : m==='in' ? 1 / dpi : 1;
    if(lastUnit !== m && m !== 'pct' && dpi > 0 && Number.isFinite(oldFactor) && Number.isFinite(newFactor)) {
      ['w','h'].forEach(id => { if($(id).value) $(id).value = +(Number($(id).value) / oldFactor * newFactor).toFixed(4); });
    }
    if(m !== 'pct') lastUnit = m;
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
    if(desktop) {
      $('selectMeta').hidden = $('keepMeta').checked;
      $('privacy').hidden = !$('keepMeta').checked;
      $('privacy').textContent = tr('Pełne EXIF, możliwe GPS');
    }
    $('limitHint').hidden=mode==='pct' || !$('noUp').checked;
    const f = currentFormat();
    $('qBox').style.opacity = f==='png' || f==='tiff' ? .4 : 1;
    $('maxBox').hidden = f==='png' || f==='tiff';
    $('positionBox').hidden = mode==='pct' || $('fit').value!=='cover';
    const dpi = +$('dpi').value;
    if(!Number.isInteger(dpi) || dpi < 1 || dpi > 2400) { $('sizeHint').textContent = tr('DPI musi być liczbą całkowitą od 1 do 2400.'); return; }
    const factor = mode==='cm' ? dpi / 2.54 : mode==='in' ? dpi : 1;
    const parts = [];
    const width=+$('w').value, height=+$('h').value;
    if(document.querySelector('#variants input:checked')) {
      parts.push(tr('Rozmiary określają wybrane presety. Aby wpisać wymiary, wybierz „Wróć do jednego rozmiaru”.'));
    } else if(mode!=='pct' && (width || height)) {
      parts.push(tr('Pole docelowe: {w} × {h} px.',{w:width ? Math.max(1,Math.round(width*factor)) : 'auto',h:height ? Math.max(1,Math.round(height*factor)) : 'auto'}));
      if(width && height && $('fit').value==='pad') parts.push(tr('Wolne miejsce wypełni kolor ramki. Zdjęcie zachowa proporcje.'));
      if(width && height && $('fit').value==='contain') parts.push(tr('Dopasowanie może dać mniejszy wynik niż podane wymiary.'));
    } else if(mode!=='pct') parts.push(tr('Bez szerokości i wysokości liczba pikseli pozostanie bez zmian.'));
    if(+$('border').value > 0) parts.push(tr('Ramka: {px} px z każdej strony.',{px:Math.round(+$('border').value/25.4*dpi)}));
    $('sizeHint').textContent = parts.join(' ');
  }

  function settings(){
    return { mode, width:$('w').value, height:$('h').value, dpi:+$('dpi').value, percent:+$('pct').value, noUp:$('noUp').checked,
      fit:$('fit').value, autoOrient:$('autoOrient').checked, position:$('position').value, format:currentFormat().replace('jpg','jpeg'),
      quality:+$('q').value, maxKB:$('maxKB').value, border:$('border').value, borderColor:$('borderColor').value,
      wmText:$('wmText').value, wmPos:$('wmPos').value, wmOpacity:+$('wmOpacity').value, wmSize:+$('wmSize').value,
      author: Boolean(desktop) && $('author').checked, camera: Boolean(desktop) && $('camera').checked,
      keepMetadata: Boolean(desktop) && $('keepMeta').checked };
  }

  const variants = [...PRESETS, ...PRINT].map(([label,w,h],i) => {
    const row = document.createElement('label'), box = document.createElement('input');
    row.className='check'; box.type='checkbox';
    row.append(box,document.createTextNode(' '+label)); $('variants').append(row);
    box.onchange = () => {
      if(new Set(items.map(it=>it.source)).size * variants.filter(v=>v.box.checked).length > 10000) {
        box.checked=false; showNotice('Zbyt wiele wyników. Wybierz mniej rozmiarów.'); return;
      }
      rebuild();
    };
    return {box,label,size:B.preset(w,h,i>=PRESETS.length)};
  });
  const direct = () => Boolean(desktop && $('direct').checked);
  let destination = null, picking = false;
  const locked = () => exporting || picking || Boolean(destination);
  if(desktop) {
    $('direct').onchange = changed;
    for(const id of ['camera','author']) $(id).onchange = changed;
  }
  function expand(source) {
    const selected = variants.filter(v => v.box.checked);
    return (selected.length ? selected : [null]).map(variant => ({...source,source,variant}));
  }
  function clearVariants() {
    if(!variants.some(v => v.box.checked)) return;
    variants.forEach(v => v.box.checked=false);
    rebuild();
  }
  $('singleSize').onclick = clearVariants;
  function updateBatchHint() {
    const active=variants.filter(v=>v.box.checked);
    $('batchHint').hidden=!active.length;
    for(const id of ['w','h','fit','autoOrient','modePx','modeCm','modeIn','modePct','pct']) $(id).disabled=active.length>0;
    $('batchHint').textContent=tr('Kilka rozmiarów naraz')+' · '+active.map(v=>tr(v.label)).join(' / ');
  }
  function rebuild() {
    updateBatchHint();
    const sources = [...new Set(items.map(it => it.source))];
    for(const it of items) { it.removed=true; clearOutput(it); }
    items.length=0;
    for(const source of sources) items.push(...expand(source));
    changed();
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

  const deferredSources = [];
  function flushSources() { if(!locked() && deferredSources.length) addItems(deferredSources.splice(0)); }
  function addItems(list) {
    if (locked()) {
      deferredSources.push(...list);
      return;
    }
    const existing = new Set(items.map(it => it.source)).size;
    const max = Math.min(10000, Math.floor(10000 / Math.max(1,variants.filter(v=>v.box.checked).length)));
    const skipped = list.splice(Math.max(0,max-existing));
    if(skipped.length) {
      skipped.forEach(releaseSource);
      showNotice('Pominięto pliki ponad limit 10 000 wyników: {count}.',{count:skipped.length});
    }
    for(const source of list) for(const it of expand(source)) {
      it.status = desktop ? 'queued' : 'pending'; touch(it); items.push(it);
    }
    if(!list.length) return;
    $('reviewContent').hidden=true;
    $('onlyErrors').checked=false;
    if(!running) stopRequested=false;
    touchAll(); render();
    if(!desktop) start();
  }
  function addFiles(fl){
    const files = Array.from(fl).filter(f => f.type !== 'image/svg+xml' && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)$/i.test(f.name)));
    addItems(files.map(f => ({ file:f, name:f.name, relative: f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') : '' })));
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

  function releaseSource(source){
    if(source.id && desktop) desktop.forgetImages([source.id]).catch(()=>{});
    if(source.url) URL.revokeObjectURL(source.url);
  }
  function clearOutput(it) {
    for(const key of ['outUrl','thumbUrl']) if(it[key]) {
      URL.revokeObjectURL(it[key]); it[key]=null;
    }
    it.blob=null; it.saved=''; it.saveError=''; it.bytes=0; it.error='';
  }
  function removeItems(list) {
    $('reviewContent').hidden=true;
    const sources = new Set(list.map(it=>it.source));
    for(const it of list) { it.removed=true; clearOutput(it); }
    const remaining = items.filter(it=>!it.removed);
    items.length=0;
    for(const it of remaining) { items.push(it); sources.delete(it.source); }
    sources.forEach(releaseSource);
    cursor=0; touchAll(); render();
  }
  $('clear').onclick = ()=>{
    ++runId; removeItems(items); notice=null; $('folderInfo').textContent='';
    $('reviewContent').replaceChildren();
  };

  // ---------- Kolejka przetwarzania ----------
  function touch(it) { it.version = (it.version || 0) + 1; }
  function touchAll() { items.forEach(touch); }
  let debounce, cursor = 0;
  function rerunSoon() {
    $('reviewContent').replaceChildren();
    ++runId;
    stopRequested=false;
    waiting=!desktop;
    cursor=0;
    for(const it of items) {
      if(it.status==='queued') continue;
      clearOutput(it);
      it.status=desktop ? 'queued' : 'pending';
      touch(it);
    }
    render();
    if(!desktop) {
      clearTimeout(debounce);
      debounce=setTimeout(()=>{ waiting=false; start(); },250);
    }
  }

  async function start() {
    if(running || waiting || (direct() && !destination)) return;
    cursor=0;
    running = true;
    if(desktop) render();
    runStats = { start: performance.now(), done: 0 };
    try {
      let id;
      do {
        id = runId; cursor=0;
        const options = settings();
        const workers = desktop ? 2 : 1;
        await Promise.all(Array.from({ length: workers }, () => worker(id, options)));
      } while(id !== runId && !stopRequested && !waiting);
    } finally {
      running = false;
      if(destination) {
        destination=null;
        if(!stopRequested) showNotice('Zakończono zapis. Zapisane pliki: {count}.',{count:items.filter(i=>i.status==='saved').length});
        touchAll(); flushSources();
      }
      if(stopRequested) items.forEach(it => { if(it.status === 'pending') { it.status = 'stopped'; touch(it); } });
      render();
    }
  }
  async function worker(id, options) {
    while(id === runId && !stopRequested) {
      const it = items[cursor++];
      if(!it) { cursor=items.length; return; }
      if(it.removed || it.status!=='pending' || it.claim===id) continue;
      it.claim=id;
      it.options={...options,...it.variant?.size,focus:it.focus};
      await processItem(it,it.options,id);
      if(destination && it.status==='ok') {
        it.status='pending';
        try {
          it.saved=await desktop.saveImage(destination.token,outputName(it,it.index),new Uint8Array(await it.blob.arrayBuffer()),subdirOf(it));
          it.status='saved';
        } catch(e) { it.status='error'; it.error=errorMessage(e); }
        URL.revokeObjectURL(it.outUrl); it.outUrl=null; it.blob=null; touch(it);
      }
      if(id===runId && !it.removed) { runStats.done++; scheduleRender(it); }
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  function stop() { stopRequested = true; render(); }
  async function runSelected(statuses, selected) {
    if(locked() || running || waiting) return;
    if(direct()) {
      picking=true; render();
      try { destination=await desktop.chooseOutput(window.i18n.language); }
      catch(e) { showNotice(errorMessage(e)); }
      finally { picking=false; render(); flushSources(); }
      if(!destination) return;
    }
    ++runId;
    for(const it of items) if((!selected || selected===it) && statuses.includes(it.status)) {
      clearOutput(it); it.status='pending'; touch(it);
    }
    stopRequested=false; touchAll(); render(); start();
  }
  $('resume').onclick = () => runSelected(['stopped']);
  $('retry').onclick = () => runSelected(['error']);
  $('convert').onclick = () => runSelected(['queued']);
  $('onlyErrors').onchange = () => { touchAll(); render(); };
  $('cancel').onclick = () => { if(exporting) { exportCancel = true; $('cancel').disabled = true; } else stop(); };

  function isBmp(bytes) { return bytes.length > 2 && bytes[0] === 0x42 && bytes[1] === 0x4D; }
  async function decodeBmp(bytes) {
    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      B.checkInput(null, bitmap.width, bitmap.height);
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const png = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Nie udało się odczytać BMP.')), 'image/png'));
      return new Uint8Array(await png.arrayBuffer());
    } finally { bitmap.close(); }
  }

  function setResult(it, r) {
    for(const key of ['outUrl','thumbUrl']) if(it[key]) URL.revokeObjectURL(it[key]);
    Object.assign(it, { bytes:r.blob.size, metadata:r.metadata||[], depth:r.depth, blob: r.blob, outUrl: URL.createObjectURL(r.blob), thumbUrl: URL.createObjectURL(r.thumb),
      w: r.w, h: r.h, outW: r.outW, outH: r.outH, dpi: r.dpi, format: r.format, quality: r.quality, overLimit: r.overLimit, animated: r.animated,
      status: 'ok', error: '' });
  }

  async function processItem(it, options, generation){
    const stale = () => generation !== runId || it.removed;
    try {
      B.checkInput(it.file);
      if(it.file && !it.source.url) it.source.url=URL.createObjectURL(it.file);
      it.url=it.source.url;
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
          metadata:result.metadata, depth:result.depth, quality: result.quality, overLimit: result.overLimit, animated: result.animated });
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
      B.checkInput(it.file,w,h);
      const tg = M.dimensions(w, h, options), x = M.extras(options);
      const type = outType(it);
      M.checkFormat(type.slice(6),tg);
      const out = document.createElement('canvas'); out.width = tg.w; out.height = tg.h;
      const ctx = out.getContext('2d');
      if(type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, tg.w, tg.h); }

      const bx = tg.border, by = tg.border, iw = tg.innerW, ih = tg.innerH;
      if(tg.crop) {
        const r = M.cropRect(w, h, iw, ih, x.position === 'attention' ? 'centre' : x.position, options.focus);
        drawScaled(ctx, bitmap, r.sx, r.sy, r.cw, r.ch, bx, by, iw, ih);
      } else if((!tg.border && !tg.pad) || tg.stretch) {
        drawScaled(ctx, bitmap, 0, 0, w, h, bx, by, iw, ih);
      } else {
        const s = Math.min(iw / w, ih / h), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
        const left = Math.round((iw - dw)/2), top = Math.round((ih - dh)/2);
        ctx.fillStyle = x.borderColor;
        ctx.fillRect(bx,by,iw,top); ctx.fillRect(bx,by+top+dh,iw,ih-top-dh);
        ctx.fillRect(bx,by,left,ih); ctx.fillRect(bx+left+dw,by,iw-left-dw,ih);
        drawScaled(ctx, bitmap, 0, 0, w, h, bx+left, by+top, dw, dh);
      }
      if(tg.border) {
        ctx.fillStyle = x.borderColor;
        ctx.fillRect(0,0,tg.w,by); ctx.fillRect(0,tg.h-by,tg.w,by);
        ctx.fillRect(0,by,bx,ih); ctx.fillRect(tg.w-bx,by,bx,ih);
      }
      drawWatermark(ctx, tg, x);
      const quality = +options.quality;
      const {result:blob,usedQuality:used,overLimit} = await M.encode(q => toBlob(out,type,q),quality,x.maxKB,type !== 'image/png', b => b.size);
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
    const folder=it.variant ? M.sanitizeName(it.variant.label) : '';
    if(!$('keepFolders').checked || !it.relative) return folder;
    return [folder,...it.relative.split(/[\\/]/).slice(0, -1).map(M.sanitizeName)].filter(Boolean).join('/');
  }
  let frame = 0;
  const completed = new Set();
  function scheduleRender(it) {
    completed.add(it);
    if(!frame) frame=requestAnimationFrame(()=>{
      frame=0;
      if(running && !waiting && !exporting) {
        for(const row of completed) if(!row.removed && row.rendered!==row.version) {
          updateRow(row,row.index);
          row.rendered=row.version;
          if(row.status==='ok'||row.status==='saved') counts.done++;
          else if(row.status==='error') counts.failed++;
          else continue;
          counts.pending--;
        }
        progress(counts);
      }
      completed.clear();
    });
  }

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
    remove.onclick = () => { removeItems([it]); };
    const retry=document.createElement('button'); retry.type='button';
    retry.onclick=()=>runSelected(['error'],it);
    act.append(link, retry, remove);
    row.append(thumb, meta, act);
    it.row = row; it.refs = { thumb, img, name, info, link, remove, retry };
  }
  function updateRow(it, index) {
    it.index=index;
    it.row.hidden=$('onlyErrors').checked && it.status!=='error';
    const r = it.refs;
    const src = it.thumbUrl || 'icons/icon-192.png';
    if(r.img.getAttribute('src') !== src) r.img.setAttribute('src', src);
    r.thumb.disabled = it.status !== 'ok';
    r.thumb.title = it.status === 'ok' ? tr('Porównaj przed i po') : '';
    r.thumb.setAttribute('aria-label', tr('Porównaj przed i po'));
    r.name.textContent = (it.variant ? tr(it.variant.label)+' · ' : '') + (it.relative || it.name); r.name.title = it.relative || it.name;
    r.info.textContent = ''; r.info.className = 'info';
    if(it.status === 'ok' || it.status === 'saved') {
      const sourceSize = it.sourceSize || (it.file && it.file.size) || 0;
      const diff = it.bytes - sourceSize, pct = sourceSize ? Math.round(Math.abs(diff) / sourceSize * 100) : 0;
      r.info.append(`${it.w}×${it.h} → ${it.outW}×${it.outH}  ·  ${fmtSize(sourceSize)} → ${fmtSize(it.bytes)} `);
      if(desktop && it.dpi) r.info.append(` · ${it.dpi} DPI · ${(it.outW/it.dpi*2.54).toFixed(2)} × ${(it.outH/it.dpi*2.54).toFixed(2)} cm `);
      if(it.quality && +$('maxKB').value > 0) r.info.append(` · ${tr('jakość {q}',{q:it.quality})} `);
      if(it.animated) r.info.append(` · ${tr('pierwsza klatka')} `);
      const s = document.createElement('span'); s.className = diff<=0?'ok':'bad'; s.textContent = diff<=0 ? `(−${pct}%)` : `(+${pct}%)`; r.info.appendChild(s);
      if(it.overLimit) { const warn = document.createElement('span'); warn.className = 'warn'; warn.textContent = ` · ${tr('nie zmieszczono w limicie rozmiaru')}`; r.info.appendChild(warn); }
      if(it.options.mode!=='pct' && (Number(it.options.width)||Number(it.options.height))) {
        const warning=B.sizeWarning(it,M);
        if(warning) {
          const message=document.createElement('div');
          message.className='warn'; message.textContent=tr(warning); r.info.append(message);
        }
      }
      if(it.status==='saved') r.info.append(' · '+tr('Zapisano')+' · '+it.saved);
      r.link.hidden = it.status==='saved'; if(it.outUrl) r.link.href = it.outUrl; r.link.download = outputName(it, index); r.link.textContent = tr('Pobierz');
    } else {
      r.link.hidden = true; r.link.removeAttribute('href');
      if(it.status === 'error') { r.info.textContent = tr(it.error); r.info.className = 'info bad'; }
      else r.info.textContent = tr(it.status==='queued' ? 'Czeka na konwersję' : it.status === 'stopped' ? 'Zatrzymano' : 'Przetwarzanie…');
    }
    r.retry.hidden=it.status!=='error';
    r.retry.disabled=locked(); r.retry.textContent=tr('Ponów');
    r.remove.textContent = tr('Usuń'); r.remove.disabled = locked();
  }

  let emptyNode = null, counts={};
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
    const done = items.filter(i => i.status === 'ok'||i.status==='saved').length, failed = items.filter(i => i.status === 'error').length;
    const pending = items.filter(i => i.status === 'pending').length, stopped = items.filter(i => i.status === 'stopped').length;
    counts={done,failed,pending};
    completed.clear();
    const busy = locked() || running || waiting;
    if(!failed && !pending && $('onlyErrors').checked) {
      $('onlyErrors').checked=false;
      for(const it of items) it.row.hidden=false;
    }
    $('tools').hidden = !items.length;
    for(const it of items) if(it.status==='error') it.refs.retry.disabled=busy;
    $('retry').disabled = busy || !failed;
    $('onlyErrors').disabled=!failed && !pending;
    $('csv').disabled = busy;
    $('inspect').disabled = busy;
    const queued = items.filter(it=>it.status==='queued').length;
    if(desktop) {
      $('convert').disabled = busy || !queued;
      $('exportHint').hidden=direct();
      const hint = picking ? 'Wybierz folder docelowy.' :
        running ? 'Trwa konwersja…' :
        queued ? (direct() ? 'Do konwersji: {count}. Po kliknięciu wybierz folder docelowy.' : 'Do konwersji: {count}. Sprawdź ustawienia i kliknij „Konwertuj”.') :
        stopped ? 'Kliknij „Wznów”, aby dokończyć konwersję.' :
        failed ? 'Sprawdź błędy lub ponów konwersję.' :
        done ? (direct() ? 'Zapis zakończony.' : 'Konwersja zakończona. Zapisz wyniki do folderu lub ZIP.') :
        'Dodaj zdjęcia i ustaw parametry konwersji.';
      $('convertHint').textContent=tr(hint,{count:queued});
    }
    $('saveFolder').hidden = !desktop || direct();
    $('zip').hidden = direct();
    $('keepFolders').disabled=locked();
    $('clear').disabled = !items.length || locked();
    if(busy || !items.length) $('reviewContent').hidden=true;
    $('zip').disabled = !done || queued > 0 || pending > 0 || busy;
    $('saveFolder').disabled = !done || queued > 0 || pending > 0 || busy;
    $('resume').hidden = !stopped || locked();
    $('resume').disabled=busy;
    $('settingsFields').disabled = locked() || Boolean(desktop && running);
    $('folder').disabled = locked();
    if(!exporting) $('zip').textContent = tr('Pobierz wszystko (ZIP)');
    progress(counts);
  }
  function progress({done,failed,pending}) {
    $('summary').textContent = items.length ? tr('{count} plik(ów), gotowych: {done}',{count:items.length,done}) : tr('Brak plików');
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
  let previewId = 0;
  let previewUrls = [];
  const bytesUrl = (id, bytes, type) => { if(id!==previewId) return ''; const url = URL.createObjectURL(new Blob([bytes], type ? { type } : {})); previewUrls.push(url); return url; };
  async function beforeUrl(it,id) {
    if(!desktop) return it.url;
    if(it.file && !/tiff?$/i.test(it.file.type + it.name)) return it.url;
    try { return bytesUrl(id,await desktop.preview(it.id ? { id: it.id } : { bytes: new Uint8Array(await it.file.arrayBuffer()) }), 'image/webp'); }
    catch { return it.id ? bytesUrl(id,await desktop.readImage(it.id)) : it.url; }
  }
  async function afterUrl(it,id) {
    if(!desktop || it.format !== 'tiff') return it.outUrl;
    return bytesUrl(id,await desktop.preview({ bytes: new Uint8Array(await it.blob.arrayBuffer()) }), 'image/webp');
  }
  async function openPreview(it) {
    if(it.status !== 'ok' || direct()) return;
    const dialog = $('previewDialog');
    $('previewTitle').textContent = it.relative || it.name;
    $('previewBeforeText').textContent = `${tr('Przed')}: ${it.w}×${it.h} · ${fmtSize(it.sourceSize || it.file.size)}`;
    $('previewAfterText').textContent = `${tr('Po')}: ${it.outW}×${it.outH} · ${fmtSize(it.blob.size)}`;
    $('previewBefore').removeAttribute('src'); $('previewAfter').removeAttribute('src');
    $('previewClose').textContent = tr('Zamknij');
    const id=++previewId;
    $('cropPanel').hidden=true;
    dialog.showModal();
    try {
      const [before, after] = await Promise.all([beforeUrl(it,id), afterUrl(it,id)]);
      if(dialog.open && id===previewId) {
        $('previewBefore').src = before; $('previewAfter').src = after;
        await $('previewBefore').decode();
        if(id===previewId && dialog.open && !locked() && !running && !waiting) setupCrop(it);
      }
    } catch(error) { if(id===previewId) $('previewAfterText').textContent = tr(errorMessage(error)); }
  }
  $('previewClose').onclick = () => $('previewDialog').close();
  $('previewDialog').addEventListener('close', () => { ++previewId; previewUrls.forEach(url => URL.revokeObjectURL(url)); previewUrls = []; $('previewBefore').removeAttribute('src'); $('previewAfter').removeAttribute('src'); });

  function setupCrop(it) {
    const tg=M.dimensions(it.w,it.h,it.options);
    if(!tg.crop) return;
    const c=$('cropView'), img=$('previewBefore'), ctx=c.getContext('2d');
    const scale=Math.min(1,800/img.naturalWidth,450/img.naturalHeight);
    c.width=Math.max(1,Math.round(img.naturalWidth*scale));
    c.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const x=$('cropX'),y=$('cropY');
    const pos=it.options.position;
    x.value=it.focus ? it.focus.x*100 : pos==='west'?0:pos==='east'?100:50;
    y.value=it.focus ? it.focus.y*100 : pos==='north'?0:pos==='south'?100:50;
    const focus=()=>({x:+x.value/100,y:+y.value/100});
    function draw() {
      const r=M.cropRect(c.width,c.height,tg.innerW,tg.innerH,pos,focus());
      x.disabled=r.cw===c.width; y.disabled=r.ch===c.height;
      ctx.drawImage(img,0,0,c.width,c.height);
      ctx.fillStyle='rgba(0,0,0,.62)'; ctx.fillRect(0,0,c.width,c.height);
      ctx.clearRect(r.sx,r.sy,r.cw,r.ch);
      ctx.drawImage(img,r.sx*img.naturalWidth/c.width,r.sy*img.naturalHeight/c.height,
        r.cw*img.naturalWidth/c.width,r.ch*img.naturalHeight/c.height,r.sx,r.sy,r.cw,r.ch);
      ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.strokeRect(r.sx,r.sy,r.cw,r.ch);
    }
    function move(e) {
      const rect=c.getBoundingClientRect();
      const r=M.cropRect(c.width,c.height,tg.innerW,tg.innerH);
      if(!x.disabled) x.value=100*((e.clientX-rect.left)*c.width/rect.width-r.cw/2)/(c.width-r.cw);
      if(!y.disabled) y.value=100*((e.clientY-rect.top)*c.height/rect.height-r.ch/2)/(c.height-r.ch);
      draw();
    }
    c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);move(e);};
    c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId)) move(e);};
    x.oninput=y.oninput=draw;
    function apply(value) {
      $('previewDialog').close();
      if(it.removed || locked()) return;
      it.focus=value; it.claim=null; clearOutput(it); it.status='pending'; touch(it);
      cursor=0; render(); start();
    }
    $('applyCrop').onclick=()=>apply(focus());
    $('resetCrop').onclick=()=>apply(null);
    draw(); $('cropPanel').hidden=x.disabled && y.disabled;
  }

  const statusText = it => tr(it.saveError ? 'Błąd' : it.saved ? 'Zapisano' :
    ({ok:'Gotowy',stopped:'Zatrzymano',queued:'Czeka na konwersję',error:'Błąd'})[it.status] || 'Przetwarzanie…');
  function resultPath(it) {
    return it.saved || (it.outW && it.bytes ? [subdirOf(it),outputName(it,it.index)].filter(Boolean).join('/') : '');
  }
  $('inspect').onclick=()=>{
    const box=$('reviewContent');
    box.hidden=!box.hidden;
    if(box.hidden) return;
    box.replaceChildren();
    for(const it of items) {
      const row=document.createElement('article');
      const path=it.relative||it.name;
      const title=document.createElement('strong');
      title.textContent=path+' → '+(resultPath(it)||(it.error ? tr(it.error) : statusText(it)));
      row.append(title);
      if(it.bytes) {
        const flags=B.review(it,M);
        const info=document.createElement('div');
        info.textContent=[it.outW+' × '+it.outH+' px', fmtSize(it.bytes),
          (2.54*it.outW/it.dpi).toFixed(2)+' × '+(2.54*it.outH/it.dpi).toFixed(2)+' cm ('+it.dpi+' DPI)',
          it.depth==='ushort'?'16 bit':'',...it.metadata].filter(Boolean).join(' · ');
        row.append(info);
        const warn=document.createElement('div'); warn.className='warn';
        warn.textContent=flags.map(f=>tr(f)).join(' · '); row.append(warn);
      }
      if(it.saveError) row.append(it.saveError);
      box.append(row);
    }
  };
  function download(blob,name) {
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  $('csv').onclick=()=>{
    const rows=[['Źródło','Wynik','Bajty','Status','Błąd'].map(s=>tr(s))];
    for(const it of items) rows.push([it.relative||it.name,resultPath(it),it.bytes||0,
      statusText(it),tr(it.saveError||it.error||'')]);
    download(new Blob([B.csv(rows)],{type:'text/csv;charset=utf-8'}),'resize.csv');
  };

  // ---------- Eksport ----------
  function exportList() {
    return items.map((it, i) => ({ it, i })).filter(({ it }) => it.status === 'ok')
      .map(({ it, i }) => ({ it, name: outputName(it, i), dir: subdirOf(it), blob: it.blob }));
  }
  async function runExport(task) {
    exporting = true; exportCancel = false; exportProgress = null; $('cancel').disabled = false; touchAll(); render();
    try { await task(); }
    catch(error) { showNotice(errorMessage(error)); }
    finally { exporting = false; exportProgress = null; $('cancel').disabled = false; touchAll(); render(); flushSources(); }
  }
  function tickExport() {
    $('progress').value=++exportProgress.done;
    $('progressText').textContent=tr('Zapisywanie {done} z {total}…',exportProgress);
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
        try { f.it.saveError=''; f.it.saved=await desktop.saveImage(output.token, f.name, new Uint8Array(await f.blob.arrayBuffer()), f.dir); saved++; }
        catch(error) { f.it.saveError=errorMessage(error); errors.push(`${f.name}: ${tr(errorMessage(error))}`); }
        tickExport();
        showNotice('Zapisano {saved}/{total} plików do {folder}', { saved, total: files.length, folder: output.folder });
        if(exportCancel) { errors.push(tr('Anulowano zapis.')); break; }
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
            f.entry=await desktop.zipAdd(archive.token, f.dir ? `${f.dir}/${f.name}` : f.name, new Uint8Array(await f.blob.arrayBuffer()));
            tickExport();
          }
          if(exportCancel) throw cancelled();
          $('cancel').disabled=true;
          const file = await desktop.zipEnd(archive.token);
          for(const f of files) { f.it.saved=file+' / '+f.entry; f.it.saveError=''; }
          showNotice('Zapisano archiwum {file}', { file });
        } catch(error) {
          await desktop.zipAbort(archive.token).catch(()=>{});
          if(error.cancelled) { showNotice('Anulowano zapis.'); return; }
          throw error;
        }
        return;
      }
      if(B.zipSize(files)>0xFFFFFFFF || files.length>65535) throw Error('ZIP jest za duży. Podziel pliki na mniejsze partie.');
      const archive = window.zip.createZip(), parts = [];
      exportProgress = { done: 0, total: files.length }; render();
      for(const f of files) {
        if(exportCancel) { showNotice('Anulowano zapis.'); return; }
        parts.push(...archive.add(f.dir ? `${f.dir}/${f.name}` : f.name, new Uint8Array(await f.blob.arrayBuffer())));
        f.entry=archive.lastName; tickExport();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      if(exportCancel) { showNotice('Anulowano zapis.'); return; }
      $('cancel').disabled=true;
      for(const part of archive.finish()) parts.push(part);
      download(new Blob(parts,{type:'application/zip'}),zipName);
      for(const f of files) f.it.saved=zipName+' / '+f.entry;
    });
  };

  window.i18n.init(() => {
    setMode(mode); updateBatchHint(); renderCustomPresets(); touchAll(); render();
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
