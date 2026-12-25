// Test wersji przeglądarkowej (Canvas) przez lokalny serwer HTTP.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const assert = require('node:assert/strict');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

(async () => {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root) || /node_modules|dist|test-results/.test(path.relative(root, file))) { res.writeHead(404); return res.end(); }
    try { const data = await fs.readFile(file); res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const fixtures = path.join(root, 'test-results', 'pwa');
  await fs.mkdir(fixtures, { recursive: true });
  const photo = path.join(fixtures, 'zdjęcie.png');
  await fs.writeFile(photo, await sharp({ create: { width: 600, height: 400, channels: 3, background: '#126aff' } }).png().toBuffer());
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch());
    const page = await browser.newPage({ acceptDownloads: true });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    assert.equal(await page.locator('#saveFolder').isHidden(), true);
    assert.equal(await page.locator('#convert').isHidden(), true);
    assert.equal(await page.locator('#fmt option[value="image/tiff"]').count(), 0);
    assert.equal(await page.locator('#keepMeta').isDisabled(), true);
    await page.locator('#w').fill('300');
    await page.locator('#h').fill('300');
    await page.locator('#fit').selectOption('cover');
    await page.locator('summary',{hasText:'Ramka i znak wodny'}).click();
    await page.locator('#border').fill('5');
    await page.locator('#dpi').fill('254');
    await page.locator('#wmText').fill('© Test');
    await page.locator('#fmt').selectOption('image/png');
    await page.locator('#file').setInputFiles(photo);
    await page.waitForFunction(() => document.querySelector('#list').textContent.includes('600×400 → 300×300') && !document.querySelector('#zip').disabled);
    const download = page.waitForEvent('download');
    await page.locator('.act a').click();
    const file = path.join(fixtures, 'wynik.png');
    await (await download).saveAs(file);
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 300); assert.equal(info.height, 300);
    // 5 mm przy 254 DPI = 50 px białej ramki; środek ma kolor zdjęcia.
    assert.deepEqual(Array.from(data.subarray(0, 3)), [255, 255, 255]);
    const mid = (150 * 300 + 150) * 3;
    assert.deepEqual(Array.from(data.subarray(mid, mid + 3)), [18, 106, 255]);
    const zip = page.waitForEvent('download');
    await page.locator('#zip').click();
    const archive = path.join(fixtures, 'wyniki.zip');
    await (await zip).saveAs(archive);
    assert.equal((await fs.readFile(archive)).readUInt32LE(0), 0x04034b50);
    const report=page.waitForEvent('download');
    await page.click('#csv');
    const csv=await fs.readFile(await (await report).path(),'utf8');
    assert.match(csv,/zdjęcie.png/); assert.match(csv,/wynik|Zapisano/i);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>!!window.batch && !!window.imageMath);
    await page.setInputFiles('#file',photo);
    await page.waitForFunction(()=>!document.querySelector('#zip').disabled);
    assert.deepEqual(errors, []);
    console.log('OK: PWA — Canvas, przycięcie, ramka w mm, znak wodny, pobieranie i ZIP.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
