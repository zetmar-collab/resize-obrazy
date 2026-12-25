const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const sharp = require('sharp');
const assert = require('node:assert/strict');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const temporary=await fs.mkdtemp(path.join(root,'test-results','portable-'));
  const server=net.createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  const child=spawn(path.join(root,'dist',`Resize-Obrazy-${require('../package.json').version}-Windows-x64.exe`),[
    `--remote-debugging-port=${port}`,`--user-data-dir=${temporary}`
  ],{windowsHide:true,stdio:'ignore'});
  let browser;
  try {
    const deadline=Date.now()+60000;
    while(Date.now()<deadline) {
      try { browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:1000}); break; }
      catch { await new Promise(resolve=>setTimeout(resolve,500)); }
    }
    assert.ok(browser,'Portable EXE did not start within 60 seconds');
    const page=browser.contexts()[0].pages()[0];
    await page.waitForSelector('#language');
    await page.locator('#language').selectOption('en');
    await page.locator('#theme').selectOption('dark');
    assert.equal(await page.title(),'Image Resizer');
    const image=await sharp({create:{width:600,height:400,channels:3,background:'blue'}}).png().toBuffer();
    assert.equal(await page.textContent('#convert'),'Convert');
    assert.equal(await page.isDisabled('#convert'),true);
    await page.fill('#w','240');
    await page.setInputFiles('#file',{name:'input.png',mimeType:'image/png',buffer:image});
    assert.match(await page.innerText('#list'),/Waiting for conversion/);
    await page.click('#convert');
    await page.waitForSelector('#saveFolder:enabled');
    assert.match(await page.innerText('#list'),/240×160/);
    await page.fill('#w','120');
    assert.ok(await page.isDisabled('#zip'));
    await page.click('#convert');
    await page.waitForSelector('#saveFolder:enabled');
    assert.match(await page.innerText('#list'),/120×80/);
    await page.click('#clear');
    const portrait=await sharp({create:{width:1080,height:1350,channels:3,background:'blue'}}).png().toBuffer();
    await page.setInputFiles('#file',{name:'portrait.png',mimeType:'image/png',buffer:portrait});
    await page.fill('#w','1080');await page.fill('#h','1920');
    await page.click('#convert'); await page.waitForSelector('#saveFolder:enabled');
    const actual=await page.locator('.act a').evaluate(async a=>{
      const img=new Image(); img.src=a.href; await img.decode();
      return [img.naturalWidth,img.naturalHeight];
    });
    assert.deepEqual(actual,[1080,1920]);
    const result=await page.evaluate(async bytes=>{
      const result=await window.desktop.resize(new Uint8Array(bytes),{
        mode:'cm',width:2.54,height:1.27,dpi:300,percent:50,noUp:false,fit:'stretch',format:'png',quality:88
      });
      return {width:result.width,height:result.height,data:Array.from(result.data)};
    },Array.from(image));
    const metadata=await sharp(Buffer.from(result.data)).metadata();
    assert.equal(metadata.width,300);assert.equal(metadata.height,150);assert.equal(metadata.density,300);
    await page.close();
    console.log('OK: przenośny EXE uruchomiony, angielski, ciemny motyw, natywna obróbka cm/DPI.');
  } finally {
    if(browser) await browser.close();
    if(child.exitCode===null && !browser) child.kill();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
