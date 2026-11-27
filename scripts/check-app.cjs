// Integration check for the actual Electron window and its IPC bridge.
const { _electron: electron } = require('playwright');
const sharp = require('sharp');
const readExif = require('exif-reader');
const fs = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

function zipNames(buffer) {
  const end = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(end), 0x06054b50);
  const names = [];
  let p = buffer.readUInt32LE(end + 16);
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    const length = buffer.readUInt16LE(p + 28), size = buffer.readUInt32LE(p + 20), local = buffer.readUInt32LE(p + 42);
    const data = buffer.subarray(local + 30 + buffer.readUInt16LE(local + 26), local + 30 + buffer.readUInt16LE(local + 26) + size);
    assert.equal(zlib.crc32(data), buffer.readUInt32LE(p + 16));
    names.push(buffer.subarray(p + 46, p + 46 + length).toString('utf8'));
    p += 46 + length;
  }
  return names;
}
async function listFiles(dir, prefix = '') {
  const result = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.name === 'profile') continue;
    if (entry.isDirectory()) result.push(...await listFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`));
    else result.push(prefix + entry.name);
  }
  return result.sort();
}

(async()=>{
  const root=path.resolve(__dirname,'..');
  const fixtures=path.join(root,'test-results','obrazy');
  const output=path.join(root,'test-results',`wyniki-${Date.now()}`);
  await fs.rm(fixtures,{recursive:true,force:true});
  await fs.mkdir(path.join(fixtures,'podkatalog'),{recursive:true});
  await fs.mkdir(output,{recursive:true});
  const image=await sharp({create:{width:600,height:400,channels:3,background:'#126aff'}}).jpeg()
    .withExif({IFD0:{Artist:'Jan Kowalski'},IFD3:{GPSLatitudeRef:'N',GPSLatitude:'52/1 13/1 0/1'}}).toBuffer();
  await fs.writeFile(path.join(fixtures,'zdjęcie.jpg'),image);
  await fs.writeFile(path.join(fixtures,'podkatalog','zdjęcie.jpg'),image);
  await fs.writeFile(path.join(fixtures,'uszkodzony.jpg'),'uszkodzony');
  await fs.writeFile(path.join(fixtures,'notatka.txt'),'pomijana');
  const opened=path.join(root,'test-results','otwarty.png');
  await fs.writeFile(opened,await sharp({create:{width:300,height:300,channels:3,background:'#00aa00'}}).png().toBuffer());
  // --packaged testuje dist/win-unpacked, --exe=<ścieżka> dowolną zainstalowaną kopię.
  const exeArg=process.argv.find(arg=>arg.startsWith('--exe='));
  const packaged=process.argv.includes('--packaged')||Boolean(exeArg);
  const executable=exeArg ? exeArg.slice(6) : path.join(root,'dist','win-unpacked','Resize Obrazy.exe');
  const profile=`--user-data-dir=${path.join(output,'profile')}`;
  // Plik przekazany jako argument, tak jak z menu „Wyślij do”.
  const app=await electron.launch(packaged ? {executablePath:executable,args:[profile,opened]} : {args:[root,profile,opened]});
  try {
    const page=await app.firstWindow();
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    await page.waitForSelector('#modeCm');
    console.log('Uruchomiono:',await page.title());
    assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
    assert.equal(await page.evaluate(()=>typeof window.desktop.resizeFile),'function');
    // Plik z argumentów wiersza poleceń.
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('otwarty.png')&&document.querySelector('#summary').textContent.includes('gotowych: 1'));
    assert.ok((await page.locator('#folderInfo').textContent()).includes('Otwarto 1'));
    await page.locator('#clear').click();
    // Dialogs are the only mocked element; folder scan, processing and disk writes are real.
    await app.evaluate(({dialog}, paths)=>{
      dialog.showOpenDialog=async (_win,options)=>({canceled:false,filePaths:[options.title.includes('gotowe') ? paths.output : paths.fixtures]});
      dialog.showSaveDialog=async ()=>({canceled:false,filePath:paths.zip});
    },{fixtures,output,zip:path.join(output,'wyniki')});
    await page.locator('#modeCm').click();
    await page.locator('#w').fill('2.54');
    await page.locator('#h').fill('1.27');
    await page.locator('#fit').selectOption('stretch');
    await page.locator('#fmt').selectOption('image/png');
    await page.locator('#noUp').uncheck();
    await page.locator('#recursive').check();
    await page.locator('#keepFolders').check();
    await page.locator('#nameTpl').fill('{n}-{name}');
    await page.locator('#folder').click();
    await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('3 plik(ów), gotowych: 2')&&!document.querySelector('#saveFolder').disabled);
    assert.equal(await page.locator('.item').count(),3);
    assert.ok((await page.locator('#list').innerText()).includes('300×150'));
    assert.ok((await page.locator('#list').innerText()).includes('Nie udało się wczytać obrazu.'));
    assert.equal(await page.locator('#progressBox').isHidden(),true);
    // Podgląd przed/po.
    await page.locator('.item .thumb:not([disabled])').first().click();
    await page.waitForFunction(()=>document.querySelector('#previewDialog').open&&document.querySelector('#previewAfter').complete&&document.querySelector('#previewAfter').naturalWidth===300&&document.querySelector('#previewBefore').naturalWidth===600);
    await page.locator('#previewClose').click();
    await page.locator('#saveFolder').click();
    await page.waitForFunction(()=>document.querySelector('#folderInfo').textContent.includes('Zapisano 2/2'));
    const saved=(await listFiles(output));
    assert.deepEqual(saved,['003-zdjęcie.png','podkatalog/001-zdjęcie.png']);
    for(const file of saved) {
      const metadata=await sharp(path.join(output,file)).metadata();
      assert.equal(metadata.width,300); assert.equal(metadata.height,150); assert.equal(metadata.density,300);
      assert.equal(Boolean(metadata.isPalette),false);
      assert.equal(readExif(metadata.exif).GPSInfo,undefined);
    }
    await page.locator('#zip').click();
    await page.waitForFunction(()=>document.querySelector('#folderInfo').textContent.includes('Zapisano archiwum'));
    assert.deepEqual(zipNames(await fs.readFile(path.join(output,'wyniki.zip'))),['podkatalog/001-zdjęcie.png','003-zdjęcie.png']);
    // Własny preset: zapis, zmiana ustawień, przywrócenie.
    await page.locator('#presetDetails summary').click();
    await page.locator('#presetName').fill('Test 2,54');
    await page.locator('#savePreset').click();
    await page.locator('#modeIn').click();
    assert.equal(await page.locator('#w').inputValue(),'1');
    assert.equal(await page.locator('#h').inputValue(),'0.5');
    await page.locator('#customPresets .chip',{hasText:'Test 2,54'}).click();
    assert.equal(await page.locator('#modeCm').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#w').inputValue(),'2.54');
    // Preset odbitki 10×15 z dopasowaniem orientacji.
    await page.locator('#printPresets .chip',{hasText:'10×15 cm'}).click();
    assert.equal(await page.locator('#fit').inputValue(),'cover');
    assert.equal(await page.locator('#positionBox').isVisible(),true);
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('1772×1181')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#modeIn').click();
    await page.locator('#w').fill('1');
    await page.locator('#h').fill('0.5');
    await page.locator('#fit').selectOption('stretch');
    await page.locator('#autoOrient').uncheck();
    await page.locator('#dpi').fill('150');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('150×75')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#dpi').fill('0');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('DPI musi'));
    assert.equal(await page.locator('#saveFolder').isDisabled(),true);
    await page.locator('#dpi').fill('300');
    await page.waitForFunction(()=>!document.querySelector('#saveFolder').disabled);
    // Limit rozmiaru pliku.
    await page.locator('#fmt').selectOption('image/jpeg');
    await page.locator('#maxKB').fill('1');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('jakość 40')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#maxKB').fill('');
    await page.locator('#clear').click();
    assert.equal(await page.locator('.item').count(),0);
    // Zatrzymanie kolejki i wznowienie.
    await app.evaluate(({dialog}, folder)=>{ dialog.showOpenDialog=async ()=>({canceled:false,filePaths:[folder]}); },fixtures);
    await page.locator('#modePx').click();
    await page.locator('#w').fill('100');
    await page.locator('#h').fill('');
    await page.locator('#folder').click();
    await page.locator('#cancel').click({timeout:2000}).catch(()=>{});
    await page.waitForFunction(()=>!document.querySelector('#summary').textContent.includes('Brak')&&!Array.from(document.querySelectorAll('.info')).some(e=>e.textContent==='Przetwarzanie…'));
    if(await page.locator('#resume').isVisible()) await page.locator('#resume').click();
    await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('gotowych: 2'));
    await page.locator('#clear').click();
    await page.locator('#file').setInputFiles(path.join(fixtures,'zdjęcie.jpg'));
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('100×67')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#language').selectOption('en');
    assert.equal(await page.title(),'Image Resizer');
    assert.equal(await page.locator('#saveFolder').textContent(),'Save to folder');
    assert.equal(await page.locator('#zip').textContent(),'Download all (ZIP)');
    assert.equal(await page.locator('#summary').textContent(),'1 file(s), ready: 1');
    assert.equal(await page.locator('#maxKB').getAttribute('placeholder'),'no limit');
    assert.ok((await page.locator('#wLabel').textContent()).includes('Width'));
    assert.ok((await page.locator('#customPresets').textContent()).includes('Test 2,54'));
    await page.locator('#theme').selectOption('dark');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
    await page.locator('#dpi').fill('0');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('DPI must be a whole number'));
    await page.locator('#dpi').fill('300');
    await page.waitForFunction(()=>!document.querySelector('#saveFolder').disabled);
    assert.deepEqual(errors,[]);
    await fs.mkdir(path.join(root,'output','playwright'),{recursive:true});
    await page.screenshot({path:path.join(root,'output','playwright',packaged?'packaged.png':'desktop.png'),fullPage:true});
    await page.reload();
    assert.equal(await page.title(),'Image Resizer');
    assert.equal(await page.locator('#language').inputValue(),'en');
    assert.equal(await page.locator('#theme').inputValue(),'dark');
    assert.equal(await page.locator('#nameTpl').inputValue(),'{n}-{name}');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
    await page.locator('#theme').selectOption('light');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
    await page.locator('#language').selectOption('pl');
    assert.equal(await page.title(),'Zmiana rozmiaru obrazów');
    console.log('OK: argumenty, foldery, podkatalogi, struktura folderów, szablon nazw, bezstratny PNG, usuwanie GPS, podgląd, ZIP na dysk, presety, odbitki, limit KB, zatrzymanie, PL/EN i motywy.');
  } finally { await app.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
