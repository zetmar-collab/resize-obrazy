const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const readExif = require('exif-reader');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { resize, preview, scanFolder, saveUnique } = require('../desktop/engine.cjs');
const { dimensions } = require('../image-math.js');
const defaults = { mode:'px', width:0, height:0, dpi:300, percent:50, noUp:false, fit:'contain', format:'png', quality:88 };
const fixture = () => sharp({create:{width:600,height:400,channels:4,background:{r:12,g:45,b:90,alpha:0.5}}}).png().toBuffer();
// Obraz o wielu kolorach: paleta 256 kolorów nie może go odwzorować bez strat.
function gradient(width = 400, height = 300) {
  const raw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) { raw[i*3] = i % 256; raw[i*3+1] = (i >> 3) % 256; raw[i*3+2] = (i * 7) % 256; }
  return { raw, width, height };
}
const withGps = async () => {
  const g = gradient();
  return sharp(g.raw, { raw: { width: g.width, height: g.height, channels: 3 } }).jpeg()
    .withExif({ IFD0: { Artist: 'Jan Kowalski', Make: 'Aparat' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '52/1 13/1 0/1' } }).toBuffer();
};

test('centymetry i cale dają takie same piksele przy 300 DPI', async () => {
  const input=await fixture();
  const cm=await resize(input,{...defaults,mode:'cm',width:2.54,height:2.54,fit:'cover'});
  const inch=await resize(input,{...defaults,mode:'in',width:1,height:1,fit:'cover'});
  assert.equal(cm.width,300); assert.equal(cm.height,300);
  assert.equal(inch.width,cm.width); assert.equal(inch.height,cm.height);
});
for(const format of ['jpeg','png','webp','avif','tiff']) test(`${format}: zapis i odczyt 300 DPI; zmiana samego DPI nie zmienia pikseli`,async()=>{
  const output=await resize(await fixture(),{...defaults,format});
  const meta=await sharp(output.data).metadata();
  assert.equal(meta.format === 'heif' ? 'avif' : meta.format, format);
  if(['webp','avif'].includes(format)) assert.equal(readExif(meta.exif).Image.XResolution,300);
  else assert.equal(meta.density,300);
  if(format!=='tiff') { assert.equal(readExif(meta.exif).Image.YResolution,300); assert.equal(readExif(meta.exif).Image.ResolutionUnit,2); }
  assert.equal(meta.width,600); assert.equal(meta.height,400);
  const second=await resize(output.data,{...defaults,format,dpi:72});
  const m=await sharp(second.data).metadata();
  assert.equal(['webp','avif'].includes(format) ? readExif(m.exif).Image.XResolution : m.density,72);
  assert.equal(m.width,600); assert.equal(m.height,400);
});
test('PNG i TIFF są bezstratne: zmiana samego DPI zachowuje każdy piksel', async () => {
  const g = gradient();
  const png = await sharp(g.raw, { raw: { width: g.width, height: g.height, channels: 3 } }).png().toBuffer();
  for (const format of ['png', 'tiff']) {
    const out = await resize(png, { ...defaults, format, dpi: 150 });
    const meta = await sharp(out.data).metadata();
    assert.equal(Boolean(meta.isPalette), false, `${format} nie może używać palety`);
    const pixels = await sharp(out.data).removeAlpha().raw().toBuffer();
    assert.deepEqual(pixels, g.raw);
  }
});
test('metadane: GPS i autor są domyślnie usuwane, a na życzenie zachowane', async () => {
  const input = await withGps();
  for (const format of ['jpeg', 'png', 'webp']) {
    const stripped = await resize(input, { ...defaults, format, width: 200 });
    const exif = readExif((await sharp(stripped.data).metadata()).exif);
    assert.equal(exif.GPSInfo, undefined, `${format}: GPS musi zniknąć`);
    assert.equal(exif.Image.Artist, undefined);
    assert.equal(exif.Image.XResolution, 300);
  }
  const kept = await resize(input, { ...defaults, format: 'jpeg', width: 200, keepMetadata: true });
  const exif = readExif((await sharp(kept.data).metadata()).exif);
  assert.equal(exif.Image.Artist, 'Jan Kowalski');
  assert.ok(exif.GPSInfo);
});
test('jeden wymiar, contain, cover i stretch',async()=>{
  const input=await fixture();
  for(const [settings,w,h] of [
    [{width:300},300,200], [{height:100},150,100],
    [{width:100,height:100,fit:'contain'},100,67],
    [{width:100,height:100,fit:'cover'},100,100],
    [{width:100,height:100,fit:'cover',position:'attention'},100,100],
    [{width:100,height:100,fit:'cover',position:'north'},100,100],
    [{width:100,height:100,fit:'stretch'},100,100],
    [{mode:'pct',percent:50},300,200]
  ]) {
    const result=await resize(input,{...defaults,...settings}); assert.equal(result.width,w); assert.equal(result.height,h);
  }
});
test('1080×1350 → 1080×1920: dokładne pole, ramka i pojedynczy wymiar',async()=>{
  const input=await sharp({create:{width:1080,height:1350,channels:3,background:'blue'}}).png().toBuffer();
  for(const [width,height,border,w,h] of [[1080,1920,0,1080,1920],[1080,1920,2,1080,1920],[0,1920,0,1536,1920],[2160,0,0,2160,2700]]) {
    const out=await resize(input,{...defaults,format:'jpeg',fit:'pad',width,height,border});
    const meta=await sharp(out.data).metadata();
    assert.deepEqual([meta.width,meta.height],[w,h]);
  }
});
test('punkt kadrowania wybiera właściwą część obrazu', async () => {
  // Lewa połowa czerwona, prawa niebieska.
  const half = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#ff0000' } })
    .composite([{ input: { create: { width: 100, height: 100, channels: 3, background: '#0000ff' } }, left: 100, top: 0 }]).png().toBuffer();
  const color = async position => {
    const out = await resize(half, { ...defaults, width: 50, height: 100, fit: 'cover', position });
    const { data } = await sharp(out.data).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return data[0] > data[2] ? 'red' : 'blue';
  };
  assert.equal(await color('west'), 'red');
  assert.equal(await color('east'), 'blue');
});
test('zakaz powiększania działa we wszystkich trybach dopasowania',()=>{
  for(const fit of ['contain','cover','stretch']) {
    const target=dimensions(600,400,{...defaults,width:1200,height:1000,noUp:true,fit});
    assert.ok(target.w<=600); assert.ok(target.h<=400);
  }
});
test('orientacja EXIF jest uwzględniona przed liczeniem proporcji',async()=>{
  const input=await sharp(await fixture()).jpeg().withMetadata({orientation:6}).toBuffer();
  const result=await resize(input,{...defaults,width:200});
  assert.equal(result.sourceWidth,400); assert.equal(result.sourceHeight,600);
  assert.equal(result.width,200); assert.equal(result.height,300);
  assert.equal((await sharp(result.data).metadata()).orientation ?? 1,1);
});
test('JPG ma białe tło, PNG i WebP zachowują przezroczystość',async()=>{
  for(const format of ['png','webp','jpeg']) {
    const result=await resize(await fixture(),{...defaults,format});
    assert.equal((await sharp(result.data).metadata()).hasAlpha,format!=='jpeg');
  }
});
test('limit rozmiaru pliku obniża jakość, aż plik się zmieści', async () => {
  const g = gradient(800, 600);
  const input = await sharp(g.raw, { raw: { width: g.width, height: g.height, channels: 3 } }).png().toBuffer();
  const free = await resize(input, { ...defaults, format: 'jpeg', quality: 95 });
  const limitKB = Math.floor(free.data.length / 1024 / 2);
  const limited = await resize(input, { ...defaults, format: 'jpeg', quality: 95, maxKB: limitKB });
  assert.ok(limited.data.length <= limitKB * 1024, `${limited.data.length} > ${limitKB} KB`);
  assert.ok(limited.quality < 95 && limited.quality >= 40);
  assert.equal(limited.overLimit, false);
  const impossible = await resize(input, { ...defaults, format: 'jpeg', quality: 95, maxKB: 1 });
  assert.equal(impossible.overLimit, true); assert.equal(impossible.quality, 40);
});
test('ramka w milimetrach mieści się w polu docelowym', async () => {
  const input = await sharp({create:{width:600,height:400,channels:3,background:{r:12,g:45,b:90}}}).png().toBuffer();
  // 10 mm przy 254 DPI = 100 px; pole 10×10 cm = 1000×1000 px.
  const out = await resize(input, { ...defaults, mode: 'cm', width: 10, height: 10, dpi: 254, fit: 'contain', border: 10, borderColor: '#ff0000', format: 'png' });
  const meta = await sharp(out.data).metadata();
  assert.equal(meta.width, 1000); assert.equal(meta.height, 667);
  const { data, info } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => Array.from(data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3));
  assert.deepEqual(at(5, 5), [255, 0, 0]);
  assert.deepEqual(at(500, 333), [12, 45, 90]);
  await assert.rejects(resize(input, { ...defaults, width: 50, height: 50, fit: 'stretch', border: 50 }), /Ramka jest za szeroka/);
});
test('znak wodny zmienia piksele w wybranym rogu', async () => {
  const input = await sharp({ create: { width: 800, height: 400, channels: 3, background: '#000000' } }).png().toBuffer();
  const out = await resize(input, { ...defaults, wmText: 'TEST', wmPos: 'southeast', wmOpacity: 100, wmSize: 10 });
  const { data, info } = await sharp(out.data).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bright = (x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (data[(y * info.width + x) * 3] > 128) n++; return n; };
  assert.ok(bright(500, 300, 800, 400) > 100, 'tekst w prawym dolnym rogu');
  assert.equal(bright(0, 0, 300, 100), 0, 'brak tekstu w lewym górnym rogu');
  await assert.rejects(resize(input, { ...defaults, wmText: 'x'.repeat(101) }), /maksymalnie 100/);
});
test('nieprawidłowe dane i zbyt duże wymiary są odrzucane czytelnym komunikatem',async()=>{
  const input=await fixture();
  for(const bad of [{dpi:0},{dpi:300.5},{width:-1},{width:'foo'},{width:21000},{width:10000,height:10000,fit:'stretch'},{mode:'oops'},{quality:101},
    {position:'diagonal'},{maxKB:-5},{border:80},{borderColor:'red'},{wmPos:'top'},{wmOpacity:5},{format:'gif'}]) {
    await assert.rejects(resize(input,{...defaults,...bad}));
  }
  await assert.rejects(resize(input, null), /Nieprawidłowe ustawienia/);
  await assert.rejects(resize(Buffer.from('uszkodzony obraz'),defaults), { message: 'Nie udało się wczytać obrazu.' });
});
test('podgląd ma maksymalnie 1400 px i format WebP', async () => {
  const big = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#123456' } }).tiff().toBuffer();
  const meta = await sharp(await preview(big)).metadata();
  assert.equal(meta.format, 'webp'); assert.equal(meta.width, 1400);
});
test('miniatura wyniku ma 112×112 px', async () => {
  const out = await resize(await fixture(), defaults);
  const meta = await sharp(out.thumb).metadata();
  assert.equal(meta.width, 112); assert.equal(meta.height, 112); assert.equal(meta.format, 'webp');
});
test('katalog: podkatalogi, pomijanie innych plików, kolizje nazw i ochrona oryginałów',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'resize-test-'));
  try {
    await fs.mkdir(path.join(dir,'podkatalog'));
    const image=await fixture();
    await fs.writeFile(path.join(dir,'zdjęcie.png'),image);
    await fs.writeFile(path.join(dir,'notatka.txt'),'tekst');
    await fs.writeFile(path.join(dir,'podkatalog','zdjęcie.png'),image);
    assert.equal((await scanFolder(dir,false)).files.length,1);
    assert.equal((await scanFolder(dir,true)).files.length,2);
    const [first,second]=await Promise.all([saveUnique(dir,'wynik.png',image),saveUnique(dir,'wynik.png',image)]);
    assert.notEqual(first,second);
    assert.equal(await saveUnique(dir,'zdjęcie.png',Buffer.from('wynik')),path.join(dir,'zdjęcie-2.png'));
    assert.deepEqual(await fs.readFile(path.join(dir,'zdjęcie.png')),image);
    await assert.rejects(saveUnique(dir,'../outside.png',image));
    assert.equal(await saveUnique(dir,'a.png',image,'nowy/głębiej'),path.join(dir,'nowy','głębiej','a.png'));
    for(const subdir of ['..','../poza','nowy/../..','C:\\Windows','x:y']) await assert.rejects(saveUnique(dir,'b.png',image,subdir));
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
});
test('skan: niedostępny podkatalog jest pomijany, limit i sortowanie numeryczne', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'resize-scan-'));
  try {
    await fs.mkdir(path.join(dir, 'zablokowany'));
    for (const name of ['img10.jpg', 'img2.jpg', 'img1.jpg']) await fs.writeFile(path.join(dir, name), 'x');
    const readdir = async (target, options) => {
      if (path.basename(target) === 'zablokowany') throw Object.assign(new Error('EPERM'), { code: 'EPERM' });
      return fs.readdir(target, options);
    };
    const scan = await scanFolder(dir, true, { readdir });
    assert.deepEqual(scan.files.map(f => path.basename(f)), ['img1.jpg', 'img2.jpg', 'img10.jpg']);
    assert.equal(scan.skipped.length, 1); assert.equal(scan.truncated, false);
    const limited = await scanFolder(dir, false, { limit: 2 });
    assert.equal(limited.files.length, 2); assert.equal(limited.truncated, true);
    await assert.rejects(scanFolder(path.join(dir, 'brak')));
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('16-bit RGB PNG i TIFF zachowują próbki po zmianie DPI',async()=>{
  const values = new Uint16Array([500,800,4000,501,801,4001]);
  for (const format of ['png','tiff']) {
    const input=await sharp(values,{raw:{width:2,height:1,channels:3}}).toColourspace('rgb16').toFormat(format,{compression:'lzw'}).toBuffer();
    const out=await resize(input,{...defaults,format});
    assert.equal(out.depth,'ushort');
    assert.deepEqual(await sharp(out.data).toColourspace('rgb16').raw({depth:'ushort'}).toBuffer(),Buffer.from(values.buffer));
  }
});
test('wybrane dane EXIF bez GPS i aparatu',async()=>{
  const out=await resize(await withGps(),{...defaults,format:'jpeg',author:true});
  assert.deepEqual(out.metadata,['Artist: Jan Kowalski']);
  assert.ok(!readExif((await sharp(out.data).metadata()).exif).GPSInfo);
});
test('ręczny kadr i ograniczenie WebP',async()=>{
  const img=await sharp({create:{width:40,height:20,channels:3,background:'red'}})
    .extend({right:40,background:'blue'}).png().toBuffer();
  const out=await resize(img,{...defaults,width:20,height:20,fit:'cover',focus:{x:1,y:0.5}});
  assert.equal((await sharp(out.data).raw().toBuffer())[2],255);
  await assert.rejects(resize(img,{...defaults,width:17000,height:10,fit:'stretch',format:'webp'}),/WebP/);
});
