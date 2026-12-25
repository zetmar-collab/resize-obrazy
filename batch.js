(function(root) {
  function checkInput(file, w, h) {
    if (file?.size > 300 * 1024 * 1024) throw Error('Plik przekracza limit 300 MB.');
    if (w * h > 80000000) throw Error('Obraz przekracza limit 80 megapikseli.');
  }

  function preset(width, height, print) {
    return {mode: print ? 'cm' : 'px', width, height, fit:height ? 'cover' : 'contain',
      autoOrient: print, ...(print ? {dpi:300} : {})};
  }

  function csv(rows) {
    const quote = value => {
      const text = String(value ?? '');
      const safe = /^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replace(/"/g,'""') + '"';
    };
    return '\uFEFF' + rows.map(row => row.map(quote).join(';')).join('\r\n');
  }

  function zipSize(files) {
    const encoder = new TextEncoder();
    return files.reduce((total,f) => total + f.blob.size + 76 +
      2 * (encoder.encode(f.dir + '/' + f.name).length + 8), 22);
  }

  function sizeWarning(it, math) {
    const s=it.options;
    if(s.mode==='pct') return '';
    if(s.noUp) {
      let target;
      try { target=math.dimensions(it.w,it.h,{...s,noUp:false}); } catch { target=null; }
      if(!target || target.w!==it.outW || target.h!==it.outH)
        return 'Wymiary ograniczone. Odznacz „Nie powiększaj mniejszych zdjęć”, aby uzyskać większy obraz.';
    }
    if(s.fit==='contain' && +s.width && +s.height) {
      const factor=s.mode==='cm' ? s.dpi/2.54 : s.mode==='in' ? s.dpi : 1;
      const w=Math.round(s.width*factor), h=Math.round(s.height*factor);
      if((w!==it.outW || h!==it.outH) && !(s.autoOrient && w===it.outH && h===it.outW))
        return 'Zachowano proporcje w granicach pola. Aby uzyskać oba wymiary, wybierz dokładny rozmiar lub przycięcie.';
    }
    return '';
  }

  function review(it, math) {
    const s = it.options;
    let target;
    try { target = math.dimensions(it.w,it.h,{...s,noUp:false}); }
    catch { target = {w:Infinity,h:Infinity}; }
    const flags = [];
    if (it.outW !== target.w || it.outH !== target.h) flags.push('Ograniczono powiększenie');
    if (s.autoOrient && +s.width && +s.height && +s.width !== +s.height &&
        (s.width * 1 > s.height * 1) !== (target.w > target.h)) flags.push('Obrócono pole');
    if (it.overLimit) flags.push('nie zmieszczono w limicie rozmiaru');
    if (s.keepMetadata) flags.push('Pełne EXIF, możliwe GPS');
    if (it.animated) flags.push('pierwsza klatka');
    return flags;
  }

  const api = {checkInput,preset,csv,zipSize,review,sizeWarning};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.batch = api;
})(globalThis);
