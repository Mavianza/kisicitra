import test from 'node:test';
import assert from 'node:assert/strict';
import {config,gray,transform,explain} from '../src/core.mjs';

const blur=[1,1,1,1,1,1,1,1,1];
const sobel=[-1,0,1,-2,0,2,-1,0,1];
const identity=[0,0,0,0,1,0,0,0,0];
test('konversi grayscale dengan bobot RGB',()=>{
  assert.deepEqual([...gray([255,0,0,255,0,255,0,255,0,0,255,255],3,1)],[76,150,29]);
});
test('kernel identitas menyalin semua piksel termasuk sudut',()=>{
  const p=new Uint8Array([0,127,255,234,4,89]);
  for(const border of ['edge','zero'])assert.deepEqual(transform(p,3,2,config(identity,1,'clip',border)),p);
});
test('blur bidang datar dengan ulang tepi tetap sama, tanpa ulang tepi berubah',()=>{
  const p=new Uint8Array(9).fill(120);
  const a=transform(p,3,3,config(blur,9,'clip','edge'));
  const b=transform(p,3,3,config(blur,9,'clip','zero'));
  assert.deepEqual(a,p);assert.deepEqual([...b],[53,80,53,80,120,80,53,80,53]);
});
test('Sobel X arah dan absolut, tepi tidak terbalik',()=>{
  const p=new Uint8Array([100,100,160,100,100,160,100,100,160]);
  const q=new Uint8Array([160,100,100,160,100,100,160,100,100]);
  const e=config(sobel,1,'clip','edge');
  assert.equal(transform(p,3,3,e)[4],240);
  assert.equal(transform(q,3,3,e)[4],0);
  assert.equal(transform(q,3,3,config(sobel,1,'abs','edge'))[4],240);
});
test('inspektor konsisten dengan seluruh output pada dua tepi dan mode',()=>{
  const p=new Uint8Array([0,230,20,140,75,90,220,30,120,155,238,51]);
  for(const border of ['edge','zero'])for(const mode of ['clip','abs']){
    const options=config(sobel,3,mode,border);
    const out=transform(p,4,3,options);
    for(let i=0;i<out.length;i++){
      const e=explain(p,4,3,i%4,Math.floor(i/4),options);
      assert.equal(e.sum,e.values.reduce((a,b)=>a+b.product,0));assert.equal(e.output,out[i]);
    }
  }
});
test('konfigurasi, dimensi, dan koordinat salah ditolak',()=>{
  assert.throws(()=>config(blur,0,'clip','zero'),/Pembagi/);
  assert.throws(()=>config([1],1,'clip','zero'),/sembilan/);
  assert.throws(()=>transform(new Uint8Array(2),2,3,config(blur,9,'clip','zero')),/Dimensi/);
  assert.throws(()=>explain(new Uint8Array(1),1,1,0,1,config(identity,1,'clip','edge')),/Koordinat/);
});
