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
    assert.equal(await page.textContent('#convert'),'Konwertuj');
    await page.locator('#convert:enabled').waitFor();
    assert.match(await page.innerText('#list'),/Czeka na konwersję/);
    assert.ok(await page.isDisabled('#saveFolder'));
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('otwarty.png')&&document.querySelector('#summary').textContent.includes('gotowych: 1'));
    assert.ok((await page.locator('#folderInfo').textContent()).includes('Otwarto 1'));
    await page.locator('#clear').click();
    // Rzeczywisty zapis pionowego zdjęcia w proporcjach Stories.
    const storyDir=await fs.mkdtemp(path.join(root,'test-results','story-'));
    await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]});},storyDir);
    const original=await sharp({create:{width:1080,height:1350,channels:3,background:'blue'}}).png().withDensity(72).toBuffer();
    assert.equal(await page.isChecked('#noUp'),false);
    assert.equal(await page.inputValue('#fit'),'pad');
    await page.setInputFiles('#file',{name:'portrait.png',mimeType:'image/png',buffer:original});
    await page.fill('#w','1080'); await page.fill('#h','1920');
    await page.selectOption('#fmt','image/jpeg');
    async function checkStory(name,expectedHeight,background) {
      await page.fill('#nameTpl',name);
      await page.click('#convert');
      await page.click('#saveFolder');
      await page.waitForSelector('#settingsFields:enabled');
      const file=path.join(storyDir,name+'.jpg');
      const meta=await sharp(file).metadata();
      assert.deepEqual([meta.width,meta.height,meta.format,meta.density],[1080,expectedHeight,'jpeg',300]);
      const corner=await sharp(file).extract({left:0,top:0,width:1,height:1}).raw().toBuffer();
      assert.equal(corner[0]>240,background);
    }
    await checkStory('exact',1920,true);
    await page.selectOption('#fit','contain');
    await checkStory('fit',1350,false);
    assert.match(await page.innerText('#list'),/Zachowano proporcje/);
    await page.selectOption('#fit','cover');
    await checkStory('crop',1920,false);
    await page.check('#noUp');
    await page.click('#convert');await page.waitForSelector('#saveFolder:enabled');
    assert.match(await page.innerText('#list'),/Wymiary ograniczone/);
    await page.uncheck('#noUp');await page.click('#clear');
    console.log('OK: 1080×1350 → 1080×1920, zapis JPG 300 DPI, tło, dopasowanie i przycięcie.');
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
    await page.click('#convert');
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
    const previous=await fs.readFile(path.join(output,'wyniki.zip'));
    const aborted=await page.evaluate(async()=>{
      const archive=await window.desktop.zipBegin('pl','wyniki.zip');
      await window.desktop.zipAbort(archive.token);
      return archive.file;
    });
    assert.ok(aborted.endsWith('wyniki-2.zip'));
    assert.deepEqual(await fs.readFile(path.join(output,'wyniki.zip')),previous);
    await assert.rejects(fs.stat(aborted),{code:'ENOENT'});
    await page.check('#onlyErrors');
    assert.equal(await page.locator('.item:visible').count(),1);
    const broken=path.join(fixtures,'uszkodzony.jpg');
    await fs.writeFile(broken,image);
    await page.click('#retry');
    await page.waitForFunction(()=>document.querySelector('#summary').innerText.includes('gotowych: 3'));
    assert.equal(await page.locator('.item:visible').count(),3);
    await fs.writeFile(broken,'uszkodzony');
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
    await page.locator('#dpi').fill('72');
    await page.locator('#printPresets .chip',{hasText:'10×15 cm'}).click();
    assert.equal(await page.locator('#fit').inputValue(),'cover');
    assert.equal(await page.locator('#positionBox').isVisible(),true);
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('1772×1181')&&!document.querySelector('#saveFolder').disabled);
    assert.equal(await page.inputValue('#dpi'),'300');
    await page.locator('#presets button').nth(3).click();
    assert.equal(await page.isChecked('#autoOrient'),false);
    await page.fill('#w','1200');
    await page.click('#modePct'); await page.click('#modeCm');
    assert.equal(await page.inputValue('#w'),'10.16');
    await page.locator('#modeIn').click();
    await page.locator('#w').fill('1');
    await page.locator('#h').fill('0.5');
    await page.locator('#fit').selectOption('stretch');
    await page.locator('#autoOrient').uncheck();
    await page.locator('#dpi').fill('150');
    await page.waitForTimeout(400);
    assert.ok(await page.isDisabled('#zip'));
    assert.equal(await page.locator('.act a:visible').count(),0);
    assert.match(await page.innerText('#list'),/Czeka na konwersję/);
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('150×75')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#dpi').fill('0');
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('DPI musi'));
    assert.equal(await page.locator('#saveFolder').isDisabled(),true);
    await page.locator('#dpi').fill('300');
    await page.click('#convert');
    await page.waitForFunction(()=>!document.querySelector('#saveFolder').disabled);
    // Limit rozmiaru pliku.
    await page.locator('#fmt').selectOption('image/jpeg');
    await page.locator('#maxKB').fill('1');
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('jakość 40')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#maxKB').fill('');
    await page.locator('#clear').click();
    assert.equal(await page.locator('.item').count(),0);
    // Zatrzymanie kolejki i wznowienie.
    await app.evaluate(({dialog}, folder)=>{ dialog.showOpenDialog=async ()=>({canceled:false,filePaths:[folder]}); },fixtures);
    await page.locator('#modePx').click();
    await page.locator('#w').fill('100');
    await page.locator('#h').fill('');
    await page.evaluate(()=>{
      const cancel=document.querySelector('#cancel');
      const observer=new MutationObserver(()=>{
        if(!document.querySelector('#progressBox').hidden && !cancel.disabled) {
          observer.disconnect(); cancel.click();
        }
      });
      observer.observe(document.querySelector('#progressBox'),{attributes:true,childList:true,subtree:true});
    });
    await page.locator('#folder').click();
    await page.click('#convert');
    await page.locator('#resume').waitFor({state:'visible',timeout:6000});
    assert.match(await page.innerText('#list'),/Zatrzymano/);
    await page.locator('#resume').click();
    await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('gotowych: 2'));
    await page.locator('#clear').click();
    await page.locator('#file').setInputFiles(path.join(fixtures,'zdjęcie.jpg'));
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('100×67')&&!document.querySelector('#saveFolder').disabled);
    await page.locator('#language').selectOption('en');
    assert.equal(await page.textContent('#convert'),'Convert');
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
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelector('#list').textContent.includes('DPI must be a whole number'));
    await page.locator('#dpi').fill('300');
    await page.click('#convert');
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
    await page.setInputFiles('#file',opened);
    await page.click('#multi summary');
    await page.locator('#variants input').nth(0).check();
    await page.locator('#variants input').nth(3).check();
    await page.check('#direct');
    await page.selectOption('#fmt','image/png');
    await page.uncheck('#noUp');
    await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]});},output);
    await page.click('#convert');
    await page.waitForFunction(()=>document.querySelectorAll('.item').length===2 && document.querySelector('#list').innerText.split('Zapisano').length===3);
    const results=(await listFiles(output)).filter(name=>name.includes('otwarty'));
    assert.equal(results.length,2);
    const sizes=await Promise.all(results.map(async f=>{
      const m=await sharp(path.join(output,f)).metadata();return [m.width,m.height];
    }));
    assert.deepEqual(sizes.sort((a,b)=>a[0]-b[0]),[[1080,1920],[1200,630]]);
    await page.click('#inspect');
    assert.match(await page.innerText('#reviewContent'),/1080 × 1920/);
    await page.click('#clear');
    await page.uncheck('#direct');
    await page.click('#singleSize');
    await page.fill('#w','150'); await page.fill('#h','150');
    await page.selectOption('#fit','cover');
    await page.check('#author');
    await page.setInputFiles('#file',path.join(fixtures,'zdjęcie.jpg'));
    await page.click('#convert');
    await page.click('.thumb');
    await page.waitForSelector('#cropView',{state:'visible'});
    await page.locator('#cropX').press('End');
    await page.click('#applyCrop');
    await page.click('#inspect');
    assert.match(await page.innerText('#reviewContent'),/Jan Kowalski/);
    assert.doesNotMatch(await page.innerText('#reviewContent'),/GPS/);
    assert.deepEqual(errors,[]);
    console.log('OK: wiele rozmiarów, bezpośredni zapis, kontrola wyników, kadr, EXIF.');
    console.log('OK: argumenty, foldery, podkatalogi, struktura folderów, szablon nazw, bezstratny PNG, usuwanie GPS, podgląd, ZIP na dysk, presety, odbitki, limit KB, zatrzymanie, PL/EN i motywy.');
  } finally { await app.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
