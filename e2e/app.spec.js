import { test, expect, devices } from '@playwright/test';

function noSystemSpeech() {
  window.__audioElements=[];
  window.__systemSpeechCalls=0;
  const OriginalAudio=window.Audio;
  window.Audio=function(...args){const audio=new OriginalAudio(...args);window.__audioElements.push(audio);return audio;};
  window.Audio.prototype=OriginalAudio.prototype;
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],addEventListener(){},cancel(){},speak(){window.__systemSpeechCalls++;}}});
}
async function expectRecording(page,id) {
  await page.waitForFunction(id=>window.__audioElements?.some(audio=>audio.currentSrc.endsWith(`/audio/sl/${id}.mp3`)&&!audio.paused&&audio.currentTime>0),id);
  expect(await page.evaluate(()=>window.__systemSpeechCalls)).toBe(0);
}

async function traceGlyph(page, upper, includeCaron = true) {
  const segments = await page.locator('.game-trace-canvas').evaluate((canvas, {upper, includeCaron}) => {
    const c = document.createElement('canvas'); c.width=600; c.height=400;
    const ctx=c.getContext('2d');
    const accented=['Č','Š','Ž'].includes(upper);
    ctx.font=`700 ${accented?260:290}px Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(upper,300,['I','J','L','T'].includes(upper)?210:205,500);
    const p=ctx.getImageData(0,0,600,400).data;
    const lines=[];
    for(let y=includeCaron?30:130;y<350;y+=12){
      let start=-1;
      for(let x=0;x<=600;x++){
        const ink=x<600&&p[(y*600+x)*4+3]>100;
        if(ink&&start<0)start=x;
        if(!ink&&start>=0){if(x-start>3)lines.push([start+1,y,x-1,y]);start=-1;}
      }
    }
    return lines;
  }, {upper, includeCaron});
  const box=await page.locator('.game-trace-canvas').boundingBox();
  for(const [x1,y1,x2,y2] of segments){
    if(await page.locator('[data-action="next"]').count())break;
    await page.mouse.move(box.x+x1/600*box.width,box.y+y1/400*box.height);
    await page.mouse.down();
    await page.mouse.move(box.x+x2/600*box.width,box.y+y2/400*box.height,{steps:3});
    await page.mouse.up();
  }
}

test('welcome, all 25 letters and locked path feedback', async ({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Začni igro',exact:true})).toBeVisible();
  await expect(page.locator('.activity-card')).toHaveCount(5);
  await page.locator('.journey-stop').nth(1).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button',{name:'Igraj odklenjeni kotiček'})).toBeVisible();
  await page.getByRole('button',{name:'Zapri pojasnilo',exact:true}).click();
  await page.locator('[data-nav="letters"]').first().click();
  await expect(page.locator('.letter-tile')).toHaveCount(25);
  await expect(page.locator('[data-letter="Č"]')).toBeVisible();
  await expect(page.locator('[data-letter="Š"]')).toBeVisible();
  await expect(page.locator('[data-letter="Ž"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('mixed adventure completes all five games, earns a sticker, persists on reload', async ({page})=>{
  await page.goto('/#letters');
  await page.locator('[data-letter="Č"]').click();
  for(let i=0;i<3;i++){
    await page.locator('[data-answer="Č"]').click();
    await expect(page.locator('[data-action="next"]')).toBeVisible();
    await page.locator('[data-action="next"]').click();
  }
  await expect(page.locator('.game-trace-canvas')).toBeVisible();
  await traceGlyph(page,'Č');
  await expect(page.locator('[data-action="next"]')).toBeVisible();
  await page.locator('[data-action="next"]').click();
  for(let pair=0;pair<3;pair++){
    const cards=page.locator(`[data-pair="${pair}"]`);
    await cards.nth(0).click();await cards.nth(1).click();
  }
  await page.locator('[data-action="next"]').click();
  await expect(page.locator('.reward-sticker')).toHaveAttribute('aria-label',/Nova nalepka/);
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('sovicin-vrtec-v1')));
  expect(data.sessions).toBe(1);expect(data.rounds).toBe(5);expect(data.stickers).toHaveLength(1);
  expect(data.letters.Č.modes).toHaveLength(5);
  expect(data.letters.Č.attempts).toBe(5);
  await page.getByRole('button',{name:'Odpri album nalepk'}).click();
  await expect(page.locator('.sticker-card.is-earned')).toHaveCount(1);
  await page.reload();await expect(page.locator('.sticker-card.is-earned')).toHaveCount(1);
});

test('wrong answers gently narrow options and completion counts only once', async ({page})=>{
  await page.goto('/');await page.locator('[data-start="find"]').click();
  const wrong=page.locator('.game-option:not([data-answer="A"])').first();
  await wrong.click();await wrong.click();await expect(wrong).toBeDisabled();
  await expect(page.locator('[data-answer="A"]')).toHaveClass(/is-guided/);
  await expect(page.locator('[data-answer="A"] .game-pointing-hand')).toBeVisible();
  await page.locator('[data-answer="A"]').click();
  await expect(page.locator('[data-action="next"]')).toHaveCount(1);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('sovicin-vrtec-v1')).rounds)).toBe(1);
});

test('tracing rejects off-letter scribbles and missing caron', async ({page})=>{
  await page.goto('/#letters');await page.locator('[data-letter="Č"]').click();
  for(let i=0;i<3;i++){await page.locator('[data-answer="Č"]').click();await page.locator('[data-action="next"]').click();}
  const box=await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x+5,box.y+5);await page.mouse.down();await page.mouse.move(box.x+box.width-5,box.y+10,{steps:10});await page.mouse.up();
  await expect(page.locator('[data-action="next"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Poskusi znova'}).click();
  await traceGlyph(page,'Č',false);
  await expect(page.locator('[data-action="next"]')).toHaveCount(0);
});

test('adult gate, mute persistence and safe reset', async ({page})=>{
  await page.goto('/');
  await page.locator('[data-action="mute"]').click();
  await page.reload();await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-label','Vklopi zvok');
  await page.locator('[data-action="parents"]').click();
  await page.locator('#gate-answer').fill('0');await page.getByRole('button',{name:'Odpri pregled'}).click();
  await expect(page.locator('.gate-error')).toHaveText('Poskusite še enkrat.');
  const digits=(await page.locator('.gate-label').innerText()).match(/\d+/g).map(Number);
  await page.locator('#gate-answer').fill(String(digits[0]+digits[1]));await page.getByRole('button',{name:'Odpri pregled'}).click();
  await expect(page.locator('.parent-table tbody tr')).toHaveCount(25);
  await page.locator('[data-action="reset"]').click();await page.getByRole('button',{name:'Ne, ohrani napredek'}).click();
  await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-label','Vklopi zvok');
  await page.locator('[data-action="reset"]').click();await page.getByRole('button',{name:'Da, izbriši'}).click();
  await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-label','Izklopi zvok');
});

test('completed round can resume after navigation without duplicate progress',async({page})=>{
  await page.goto('/');await page.locator('[data-start="find"]').click();
  await page.locator('[data-answer="A"]').click();
  await page.locator('[data-nav="home"]').click();
  await page.goto('/#play');
  await expect(page.locator('[data-action="next"]')).toBeVisible();
  await page.locator('[data-action="next"]').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('sovicin-vrtec-v1')).rounds)).toBe(1);
});

test('picture menu removes slogans and explains each game without starting it',async({page})=>{
  await page.addInitScript(noSystemSpeech);
  await page.goto('/');
  await expect(page.locator('.picture-home p, .eyebrow, .hero-footnote, .activity-description, .site-footer')).toHaveCount(0);
  await expect(page.getByText('IGRAJ SE. ODKRIVAJ. RASTI.',{exact:true})).toHaveCount(0);
  await expect(page.locator('.activity-demo')).toHaveCount(5);
  await expect(page.locator('.activity-help')).toHaveCount(5);
  await page.locator('.activity-help[data-help="find"]').click();
  await expect(page.locator('.activity-choice.is-explained')).toHaveCount(1);
  await expectRecording(page,'mode-find');
  expect(new URL(page.url()).hash).not.toBe('#play');
  await page.locator('[data-action="mute"]').click();
  await page.locator('.owl-help[data-help="page"]').click();
  await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-label','Izklopi zvok');
  await expectRecording(page,'home-help');
  await page.locator('[data-start="find"]').click();
  await page.locator('.owl-help[data-help="round"]').click();
  await expectRecording(page,'find-a');
  await page.locator('[data-answer="A"]').click();
  await page.locator('.owl-help[data-help="round"]').click();
  await expect(page.locator('[data-action="next"]')).toHaveClass(/is-explained/);
  await expectRecording(page,'next-help');
});

test('bundled audio plays and stops even with no Slovenian system voice',async({page})=>{
  await page.addInitScript(noSystemSpeech);
  await page.goto('/');await page.locator('.owl-help').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectRecording(page,'home-help');
  await page.locator('[data-action="mute"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__audioElements.every(audio=>audio.paused))).toBe(true);
  await page.locator('.activity-help[data-help="match"]').click();
  await expectRecording(page,'mode-match');
  await page.locator('[data-nav="letters"]').click();
  await expectRecording(page,'letters-help');
  await page.locator('[data-letter="Ž"]').click();
  await expectRecording(page,'find-z-caron');
});

test('touchscreen Android-style browser uses real files without speech synthesis',async({browser})=>{
  const context=await browser.newContext({...devices['Pixel 5']});
  const page=await context.newPage();
  try{
    await page.addInitScript(noSystemSpeech);
    await page.goto('http://127.0.0.1:4175/');
    await page.locator('.owl-help').tap();
    await expectRecording(page,'home-help');
    await page.locator('[data-start="sound"]').tap();
    await expectRecording(page,'find-a');
    await page.locator('.game-listen').tap();
    await expectRecording(page,'word-a');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }finally{await context.close();}
});

test('a failed audio download shows retry and can recover',async({page})=>{
  await page.addInitScript(noSystemSpeech);
  await page.route('**/audio/sl/mode-find.mp3',route=>route.abort('failed'));
  await page.goto('/');
  await page.locator('.activity-help[data-help="find"]').click();
  await expect(page.locator('.owl-help')).toHaveAttribute('data-audio-state','error');
  await expect(page.locator('#audio-playback-status')).toContainText('Posnetek se ni naložil');
  await page.unroute('**/audio/sl/mode-find.mp3');
  await page.locator('.activity-help[data-help="find"]').click();
  await expectRecording(page,'mode-find');
});

test('autoplay permission rejection has a tap-to-retry cue',async({page})=>{
  await page.addInitScript(noSystemSpeech);
  await page.addInitScript(()=>{
    const originalPlay=HTMLMediaElement.prototype.play;
    let blockedOnce=false;
    HTMLMediaElement.prototype.play=function(){
      if(this.src.endsWith('/audio/sl/home-help.mp3')&&!blockedOnce){blockedOnce=true;return Promise.reject(new DOMException('User gesture required','NotAllowedError'));}
      return originalPlay.call(this);
    };
  });
  await page.goto('/');
  await page.locator('.owl-help').click();
  await expect(page.locator('.owl-help')).toHaveAttribute('data-audio-state','blocked');
  await page.locator('.owl-help').click();
  await expectRecording(page,'home-help');
});

test('all bundled MP3 assets are served under the configured public path',async({request})=>{
  const {SPEECH_CLIPS}=await import('../src/speech-catalog.js');
  for(let i=0;i<SPEECH_CLIPS.length;i+=12){
    await Promise.all(SPEECH_CLIPS.slice(i,i+12).map(async clip=>{
      const response=await request.get(`/audio/sl/${clip.id}.mp3`);
      expect(response.status(),clip.id).toBe(200);
      expect(response.headers()['content-type'],clip.id).toMatch(/audio\/(mpeg|mp3)/);
      expect((await response.body()).length,clip.id).toBeGreaterThan(250);
    }));
  }
});

test('all 25 trace shapes can be completed with accurate glyph coverage',async({page})=>{
  await page.goto('/');
  const results=await page.evaluate(async()=>{
    const {mountGame}=await import('/src/games.js');const {LETTERS}=await import('/src/content.js');
    const host=document.createElement('div');host.style.width='700px';document.body.append(host);
    const results=[];
    for(const letter of LETTERS){
      let complete=false;
      const game=mountGame(host,{mode:'trace',letter,letters:LETTERS,onComplete(){complete=true;}});
      const canvas=host.querySelector('canvas');canvas.setPointerCapture=()=>{};canvas.hasPointerCapture=()=>false;
      const c=document.createElement('canvas');c.width=600;c.height=400;const ctx=c.getContext('2d');
      ctx.font=`700 ${['Č','Š','Ž'].includes(letter.upper)?260:290}px Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter.upper,300,['I','J','L','T'].includes(letter.upper)?210:205,500);
      const pixels=ctx.getImageData(0,0,600,400).data;const r=canvas.getBoundingClientRect();
      const event=(type,x,y)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,clientX:r.left+x/600*r.width,clientY:r.top+y/400*r.height}));
      for(let y=30;y<350&&!complete;y+=12){let start=-1;for(let x=0;x<=600&&!complete;x++){
        const ink=x<600&&pixels[(y*600+x)*4+3]>100;
        if(ink&&start<0)start=x;
        if(!ink&&start>=0){if(x-start>3){event('pointerdown',start+1,y);event('pointermove',x-1,y);event('pointerup',x-1,y);}start=-1;}
      }}
      results.push({letter:letter.upper,complete});game.destroy();
    }
    host.remove();return results;
  });
  expect(results.filter(r=>!r.complete)).toEqual([]);
});

for(const width of [375,768,1024,1440]) test(`responsive pages have no horizontal overflow at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  for(const route of ['home','letters','stickers','parents']){
    await page.goto(`/#${route}`);
    await expect(page.locator('.site-header')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(route==='letters')await expect(page.locator('.letter-tile')).toHaveCount(25);
  }
});
