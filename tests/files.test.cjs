const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {createUnique, discard, finish, writeChunks} = require('../desktop/files.cjs');
const {saveUnique} = require('../desktop/engine.cjs');

test('ZIP: kolizja, anulowanie, błąd finalizacji i łącze katalogowe',async t=>{
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'resize-files-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const file=path.join(dir,'test.zip');
  await fs.writeFile(file,'old');
  const entry=await createUnique(dir,'test.zip');
  assert.equal(entry.file,path.join(dir,'test-2.zip'));
  await discard(entry);
  await assert.rejects(finish(await createUnique(dir,'test.zip'),()=>{throw Error('limit')}),/limit/);
  assert.deepEqual(await fs.readdir(dir),['test.zip']);
  assert.equal(await fs.readFile(file,'utf8'),'old');
  await fs.symlink(dir,path.join(dir,'link'),'junction');
  await assert.rejects(saveUnique(dir,'a.png',Buffer.alloc(1),'link'));
});
test('krótkie zapisy są ponawiane',async()=>{
  let result='';
  await writeChunks({write:async (buf,off)=>{result+=String.fromCharCode(buf[off]);return {bytesWritten:1}}},[Buffer.from('abc')]);
  assert.equal(result,'abc');
  await assert.rejects(writeChunks({write:async()=>({bytesWritten:0})},[Buffer.from('a')]));
});
