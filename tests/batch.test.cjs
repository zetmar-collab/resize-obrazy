const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const B=require('../batch.js');
const M=require('../image-math.js');

test('limity wejścia, procenty, mały kadr i presety',()=>{
  assert.throws(()=>B.checkInput({size:300*1024*1024+1}),/300 MB/);
  assert.throws(()=>B.checkInput(null,10000,8001),/80 mega/);
  assert.equal(M.dimensions(50,50,{mode:'pct',percent:10,width:-1,dpi:72}).w,5);
  assert.equal(M.cropRect(100,100,1,1000).cw,1);
  assert.equal(B.preset(10,15,true).dpi,300);
  assert.equal(B.preset(1080,1920,false).autoOrient,false);
});
test('CSV i oszacowanie ZIP',()=>{
  assert.equal(B.csv([['=x','"a"',12]]),'\uFEFF"\'=x";"""a""";"12"');
  assert.ok(B.zipSize([{dir:'ł',name:'a',blob:{size:100}}])>176);
});
test('limit KB nie powtarza kodowania z jakością 40',async()=>{
  const calls=[];
  const r=await M.encode(async q=>{calls.push(q);return 2048},88,1,true,n=>n);
  assert.equal(r.overLimit,true);
  assert.equal(calls.filter(q=>q===40).length,1);
});
test('PWA usuwa tylko własne wersje i pomija zapytania z parametrami',async()=>{
  const scope='https://test.invalid/app/', deleted=[], events={};
  const self={registration:{scope},clients:{claim(){}},addEventListener:(k,fn)=>events[k]=fn};
  const caches={keys:async()=>['foreign','resize:'+scope+':old'],delete:async key=>deleted.push(key)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'),'utf8'),{self,caches,URL});
  await events.activate({waitUntil:p=>p});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(deleted,['resize:'+scope+':old']);
  for(const path of ['app.js?v=3','other']) events.fetch({request:{method:'GET',url:scope+path},respondWith:assert.fail});
});
