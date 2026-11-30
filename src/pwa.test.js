import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initPwa, pwaStatus, onPwaState, installPwa, isInstalled, applyPwaUpdate } from './pwa.js';

test('manifest installs within the GitHub Pages path with fullscreen preference',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'));
  const root='https://dejancurk.github.io/ucenje-crk/';
  assert.equal(new URL(manifest.scope,root).href,root);
  assert.equal(new URL(manifest.id,root).href,root);
  assert.equal(new URL(manifest.start_url,root).href,`${root}#home`);
  assert.equal(manifest.display,'fullscreen');
  assert.ok(manifest.display_override.includes('standalone'));
  assert.equal(manifest.lang,'sl');
  for(const icon of manifest.icons){
    const bytes=readFileSync(new URL(`../public/${icon.src.replace('./','')}`,import.meta.url));
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
    const [w,h]=icon.sizes.split('x').map(Number);
    assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
  }
  assert.ok(manifest.icons.some(icon=>icon.sizes==='192x192'&&icon.purpose==='any'));
  assert.ok(manifest.icons.some(icon=>icon.sizes==='512x512'&&icon.purpose==='maskable'));
});

test('PWA installation only prompts after an explicit request and detects installed display modes',async()=>{
  const keys=['window','navigator','matchMedia'];
  const originals=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    const window=new EventTarget();window.isSecureContext=true;
    Object.defineProperty(globalThis,'window',{value:window,configurable:true});
    Object.defineProperty(globalThis,'navigator',{value:{serviceWorker:{}},configurable:true});
    globalThis.matchMedia=()=>({matches:false});
    let updates=0;const off=onPwaState(()=>updates++);
    await initPwa({enabled:false});
    assert.equal(pwaStatus().enabled,false);assert.equal(pwaStatus().installed,false);
    assert.deepEqual(await installPwa(),{outcome:'unavailable'});
    let prompts=0;
    const event=new Event('beforeinstallprompt',{cancelable:true});
    event.prompt=async()=>{prompts++;};event.userChoice=Promise.resolve({outcome:'accepted'});
    window.dispatchEvent(event);
    assert.equal(event.defaultPrevented,true);assert.equal(prompts,0);
    assert.equal(pwaStatus().installAvailable,true);
    assert.deepEqual(await installPwa(),{outcome:'accepted'});assert.equal(prompts,1);
    assert.deepEqual(await installPwa(),{outcome:'unavailable'});
    window.dispatchEvent(new Event('appinstalled'));
    assert.equal(pwaStatus().installed,true);assert.equal(applyPwaUpdate(),false);
    globalThis.matchMedia=query=>({matches:query.includes('fullscreen')});assert.equal(isInstalled(),true);
    globalThis.matchMedia=query=>({matches:query.includes('standalone')});assert.equal(isInstalled(),true);
    assert.ok(updates>2);off();
  }finally{for(const k of keys){if(originals[k])Object.defineProperty(globalThis,k,originals[k]);else delete globalThis[k];}}
});
