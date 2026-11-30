import { test, expect, chromium } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

async function ready(page) {
  await page.goto('./#parents');
  await expect(page.locator('#pwa-offline-status')).toContainText('pripravljeni za uporabo brez povezave',{timeout:60000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
}

test('production PWA has a valid scoped manifest, icons and an active offline worker',async({page,request})=>{
  await ready(page);
  const manifestResponse=await request.get('manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  const manifest=await manifestResponse.json();
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.scope).toBe('./');
  const version=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.ready;
    return {scope:registration.scope,script:registration.active.scriptURL,caches:await caches.keys()};
  });
  expect(version.scope).toBe('http://127.0.0.1:4180/ucenje-crk/');
  expect(version.script).toContain('/ucenje-crk/sw.js');
  expect(version.caches.length).toBeGreaterThan(0);
  const cdp=await page.context().newCDPSession(page);
  const installability=await cdp.send('Page.getInstallabilityErrors');
  // Playwright's isolated contexts are private profiles, where installation is intentionally disabled.
  expect(installability.installabilityErrors.filter(error=>error.errorId!=='in-incognito')).toEqual([]);
  await expect(page.locator('[data-action="pwa-update"]')).toBeHidden();
  await expect(page.locator('[data-action="pwa-install"]')).toBeVisible();
  for(const icon of manifest.icons){expect((await request.get(icon.src)).ok()).toBe(true);}
  await page.locator('[data-action="pwa-install"]').click();
  // Headless browsers may not expose a native install prompt; manual instructions remain available.
  if(await page.getByRole('dialog').count())await expect(page.getByRole('dialog')).toContainText('Dodaj na začetni zaslon');
});

test('offline cold start loads the game and an unplayed Slovenian recording',async({page,context})=>{
  await page.addInitScript(()=>{
    window.__audio=[];const OriginalAudio=window.Audio;
    window.Audio=function(...args){const audio=new OriginalAudio(...args);window.__audio.push(audio);return audio;};
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},addEventListener(){}}});
  });
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#pwa-offline-status')).toContainText('pripravljeni za uporabo brez povezave');
  await page.locator('[data-nav="letters"]').click();
  await expect(page.locator('.letter-tile')).toHaveCount(25);
  await page.locator('[data-letter="Ž"]').click();
  await page.waitForFunction(()=>window.__audio.some(audio=>audio.currentSrc.endsWith('/audio/sl/find-z-caron.mp3')&&!audio.paused&&audio.currentTime>0));
  await page.locator('[data-answer="Ž"]').click();
  await expect(page.locator('[data-action="next"]')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('sovicin-vrtec-v1')).letters.Ž.completed)).toBe(1);
  await page.goto('./?offline=1#home');
  await expect(page.getByRole('button',{name:'Začni igro',exact:true})).toBeVisible();
});

test('cached audio supports HTTP byte ranges and preserves other apps caches',async({page,context})=>{
  await page.goto('./');
  await page.evaluate(()=>caches.open('another-app-cache').then(cache=>cache.put('/unrelated',new Response('keep me'))));
  await ready(page);
  await context.setOffline(true);
  const result=await page.evaluate(async()=>{
    const response=await fetch('./audio/sl/word-z-caron.mp3',{headers:{Range:'bytes=0-99'}});
    const suffix=await fetch('./audio/sl/word-z-caron.mp3',{headers:{Range:'bytes=-32'}});
    const invalid=await fetch('./audio/sl/word-z-caron.mp3',{headers:{Range:'bytes=9999999-'}});
    return {status:response.status,range:response.headers.get('content-range'),bytes:(await response.arrayBuffer()).byteLength,suffixStatus:suffix.status,suffixBytes:(await suffix.arrayBuffer()).byteLength,invalid:invalid.status,other:await caches.has('another-app-cache')};
  });
  expect(result.status).toBe(206);expect(result.bytes).toBe(100);
  expect(result.range).toMatch(/^bytes 0-99\/\d+$/);
  expect(result.suffixStatus).toBe(206);expect(result.suffixBytes).toBe(32);
  expect(result.invalid).toBe(416);expect(result.other).toBe(true);
});

test('missing offline files are detected and can be downloaded again',async({page})=>{
  await ready(page);
  await page.evaluate(async()=>{
    for(const name of await caches.keys())if(name.startsWith('sovicin-crkovni-vrtec:')){
      const cache=await caches.open(name);await cache.delete(new URL('./audio/sl/word-a.mp3',location.href).href);
    }
  });
  await page.reload();
  await expect(page.locator('#pwa-offline-status')).toContainText('Nekatere datoteke');
  await page.locator('[data-action="pwa-retry"]').click();
  await expect(page.locator('#pwa-offline-status')).toContainText('pripravljeni za uporabo brez povezave');
});

test('an update waits for adult consent and preserves saved progress',async({page,request})=>{
  await ready(page);
  await page.locator('[data-nav="home"]').click();
  await page.locator('[data-start="find"]').click();
  await page.locator('[data-answer="A"]').click();
  const progress=await page.evaluate(()=>localStorage.getItem('sovicin-vrtec-v1'));
  expect((await request.post('__pwa_test__/update')).ok()).toBe(true);
  await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update();});
  await page.waitForFunction(async()=>Boolean((await navigator.serviceWorker.ready).waiting));
  await expect(page.locator('[data-action="next"]')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#play');
  await page.evaluate(()=>{location.hash='parents';});
  await expect(page.locator('[data-action="pwa-update"]')).toBeVisible();
  await page.locator('[data-action="pwa-update"]').click();
  await expect(page.getByRole('dialog')).toContainText('Posodobim igro');
  await Promise.all([page.waitForNavigation(),page.getByRole('button',{name:'Posodobi',exact:true}).click()]);
  expect(await page.evaluate(()=>localStorage.getItem('sovicin-vrtec-v1'))).toBe(progress);
  await expect(page.locator('#pwa-offline-status')).toContainText('pripravljeni za uporabo brez povezave');
  await expect(page.locator('[data-action="pwa-update"]')).toBeHidden();
});

test('a regular browser profile has no PWA installability errors',async({},testInfo)=>{
  const temporaryRoot=process.platform==='win32'?path.join(process.env.LOCALAPPDATA,'Temp','opencode'):tmpdir();
  const profile=await mkdtemp(path.join(temporaryRoot,'pwa-install-test-'));
  const context=await chromium.launchPersistentContext(profile,{headless:true,channel:testInfo.project.use.channel,baseURL:testInfo.project.use.baseURL});
  try{
    const page=await context.newPage();await ready(page);
    const cdp=await context.newCDPSession(page);
    const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
    expect(installabilityErrors).toEqual([]);
  }finally{await context.close();await rm(profile,{recursive:true,force:true});}
});
