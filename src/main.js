import './styles.css';
import './games.css';
import './extras.css';
import './child-ui.css';
import './picture-ui.css';
import './pwa.css';
import { LETTERS, STICKERS, MODES, GROUPS } from './content.js';
import { owlSvg, gardenSvg } from './art.js';
import { speak, playTone, setMuted, hasBundledAudio, unlockAudio, stopAudio, onAudioState, audioStatus } from './audio.js';
import { mountGame } from './games.js';
import { freshState, readState, writeState, recordRound, finishSession, groupUnlocked, levelFor } from './state.js';
import { initPwa, pwaStatus, onPwaState, installPwa, applyPwaUpdate, refreshPwa } from './pwa.js';

const app = document.querySelector('#app');
let storage;
try { storage = window.localStorage; } catch { storage = {getItem(){return null;},setItem(){throw Error();}}; }
let state = readState(storage);
let saveFailed = false;
let game = null;
let session = null;
let pendingResult = null;
setMuted(state.muted);

const icons = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 11 9-8 9 8M5 9v11h5v-6h4v6h5V9"/></svg>',
  letters: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 20 6-16 6 16M5 14h8M17 12c6-3 6 8 0 5-3-1 0-4 5-3"/></svg>',
  stickers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 13V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h8zM13 20v-5a2 2 0 0 1 2-2h5"/><path d="M7 8h.01M15 8h.01M7 12q4 5 8 0"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m11 4-6 5H2v6h3l6 5zM15 8q5 4 0 8M18 4q9 8 0 16"/></svg>',
  muted: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/></svg>'
};
const practiced = () => LETTERS.filter(l => state.letters[l.upper]?.completed > 0).length;
function persist() { saveFailed = !writeState(state, storage); }
function navigate(route) { if (location.hash === `#${route}`) render(); else location.hash = route; }
function header(route) {
  return `<header class="site-header"><a class="brand" href="#home" aria-label="Sovičin črkovni vrtec – domov">${owlSvg('brand-owl')}<span class="brand-copy"><strong>Sovičin <span>črkovni vrtec</span></strong></span></a><nav class="main-nav" aria-label="Glavna navigacija">${[['home','Domov','home'],['letters','Črke','letters'],['stickers','Nalepke','stickers']].map(([id,label,icon])=>`<button class="nav-button ${route===id?'is-active':''}" data-nav="${id}" ${route===id?'aria-current="page"':''}>${icons[icon]}<span>${label}</span></button>`).join('')}</nav><div class="header-actions"><button class="icon-button" data-action="mute" aria-label="${state.muted?'Vklopi zvok':'Izklopi zvok'}" aria-pressed="${!state.muted}">${icons[state.muted?'muted':'sound']}</button><button class="parents-button" data-action="parents" aria-label="Kotiček za odrasle">${icons.lock}</button></div></header>`;
}
function owlHelp(context = 'page') {
  return `<button class="owl-help" data-help="${context}" aria-label="Sovica, pokaži in povej, kaj naj naredim">${owlSvg('small-owl')}<span data-voice-icon aria-hidden="true">🔊</span></button>`;
}
const modeLabels = {find:'POIŠČI',match:'POVEŽI',sound:'POSLUŠAJ',trace:'NARIŠI',memory:'SPOMIN'};
function modeDemo(id) {
  const demos = {
    find:'<span class="demo-letters"><span class="demo-selected">A</span><span>B</span><span>Č</span></span>',
    match:'<span class="demo-match"><span>🐝</span><span>↔</span><span>Č</span></span>',
    sound:'<span class="demo-sound"><span>🔊</span><span class="demo-letter">Š</span></span>',
    trace:'<span class="demo-trace">A<span class="demo-finger">👆</span></span>',
    memory:'<span class="demo-memory"><span>A</span><span>A</span><span>?</span></span>',
  };
  return `<span class="activity-demo" aria-hidden="true">${demos[id]}</span>`;
}
function activityCards() {
  return `<div class="activity-grid">${MODES.map(m=>`<div class="activity-choice" style="--card-color:${m.color}"><button class="activity-card" data-start="${m.id}" style="--card-color:${m.color}" aria-label="Igra ${m.title}">${modeDemo(m.id)}<span class="activity-title">${modeLabels[m.id]}</span></button><button class="activity-help" data-help="${m.id}" aria-label="Poslušaj, kako se igra ${m.title}">🔊</button></div>`).join('')}</div>`;
}
function home() {
  const nextGroup = GROUPS.findIndex(g => !g.letters.every(l => state.letters[l]?.completed));
  const groupIndex = nextGroup < 0 ? 0 : nextGroup;
  return `<div class="picture-home"><section class="picture-hero"><div class="picture-hero-actions"><h1>IGRAVA SE!</h1><button class="button button-primary play-button" data-start="journey" data-group="${groupIndex}" aria-label="Začni igro"><span class="play-symbol" aria-hidden="true">▶</span><span>IGRAJ</span></button>${owlHelp()}</div><div class="picture-hero-art" aria-hidden="true">${gardenSvg()}${owlSvg('owl-illustration')}<span class="floating-letter letter-a">A</span><span class="floating-letter letter-b">B</span><span class="floating-letter letter-c">Č</span></div></section>
  <section aria-labelledby="games-heading"><div class="picture-section-heading"><h2 id="games-heading">🎲 IGRE</h2></div>${activityCards()}</section>
  <section class="picture-journey"><div class="picture-section-heading"><h2>🌈 POT</h2><span class="pill" aria-label="Raziskanih ${practiced()} od 25 črk">🌱 ${practiced()} / 25</span></div><div class="journey-stops">${GROUPS.map((g,i)=>{const unlocked=groupUnlocked(state,GROUPS,i); const done=g.letters.every(l=>state.letters[l]?.completed);return `<button class="journey-stop ${!unlocked?'is-locked':''} ${done?'is-done':''}" data-group="${i}" data-start="journey" aria-label="${g.title}${!unlocked?', še zaklenjeno':''}" style="--stop-color:${g.color}"><span class="stop-icon" aria-hidden="true">${unlocked?g.icon:'🔒'}${done?'<span class="stop-check">✓</span>':''}</span><span class="stop-name">${i+1}</span><small>${g.letters.join(' · ')}</small></button>`;}).join('')}</div></section></div>`;
}
function lettersPage() {
  return `<div class="picture-page-heading"><h1>🔤 ČRKE</h1>${owlHelp()}</div><div class="letter-grid">${LETTERS.map(l=>`<button class="letter-tile" data-letter="${l.upper}" style="--tile-color:${l.color}" aria-label="Črka ${l.upper}, ${l.word}. Začni igro."><span class="letter-upper">${l.upper}</span>${state.sessions>=3?`<span class="letter-lower">${l.lower}</span>`:''}<span class="letter-emoji" aria-hidden="true">${l.emoji}</span><span class="letter-word">${l.word}</span>${state.letters[l.upper]?.completed?'<span class="letter-status" aria-label="Že raziskana">✓</span>':''}</button>`).join('')}</div>`;
}
function stickersPage() {
  return `<div class="picture-page-heading"><h1>🌟 NALEPKE <span class="pill" aria-label="${state.stickers.length} od ${STICKERS.length} nalepk">${state.stickers.length} / ${STICKERS.length}</span></h1>${owlHelp()}</div><div class="sticker-grid">${STICKERS.map(s=>{const earned=state.stickers.includes(s.id);return `<div class="sticker-card ${earned?'is-earned':'is-unearned'}" style="--sticker-color:${s.color}" role="img" aria-label="${earned?s.name:'Zaklenjena nalepka'}"><span class="sticker-art" aria-hidden="true">${s.emoji}</span><span class="sticker-seal" aria-hidden="true">${earned?'✓':'🔒'}</span></div>`;}).join('')}</div><div class="album-cta"><button class="button button-primary play-button" data-start="journey" aria-label="Igraj za novo nalepko"><span class="play-symbol" aria-hidden="true">▶</span> IGRAJ</button></div>`;
}
function parentsPage() {
  return `<div class="page-heading"><span class="eyebrow">ZA STARŠE IN VZGOJITELJE</span><h1>Majhni koraki, lep napredek.</h1><p>Pregled raziskovanja, ne ocena znanja. Otroka spodbudite in sledite njegovemu tempu.</p></div>
  <div class="stat-grid"><div class="stat-card"><span>🌱</span><strong>${practiced()} <small>/ 25</small></strong><p>raziskanih črk</p></div><div class="stat-card"><span>🧭</span><strong>${state.sessions}</strong><p>končanih pustolovščin</p></div><div class="stat-card"><span>✨</span><strong>${state.stickers.length}</strong><p>zbranih nalepk</p></div></div>
  <div class="progress-card"><h2>Kako gre posamezni črki?</h2><p>»Raziskana« pomeni vsaj eno končano nalogo. »Utrjujem« pomeni več vaj v različnih igrah.</p><div class="table-scroll"><table class="parent-table"><thead><tr><th>Črka</th><th>Opravljene naloge</th><th>Različne igre</th><th>Raziskovanje</th></tr></thead><tbody>${LETTERS.map(l=>{const p=state.letters[l.upper];return `<tr><th scope="row">${l.upper} <span>${l.word}</span></th><td>${p?.completed||0}</td><td>${p?.modes.length||0} / 5</td><td><span class="status-badge ${p?'has-progress':''}">${!p?'Še čaka':p.modes.length>=3&&p.completed>=3?'Utrjujem':'Raziskana'}</span></td></tr>`;}).join('')}</tbody></table></div></div>
  <div class="parent-info-grid"><section class="progress-card"><h2>🔒 Zasebno in preprosto</h2><p>Brez prijave, oglasov ali beleženja glasu. Napredek se shranjuje samo v tem brskalniku. Brisanje podatkov brskalnika izbriše tudi napredek.</p><p>${saveFailed?'⚠ Shranjevanje ni na voljo. Napredek velja samo do zaprtja strani.':'✓ Lokalno shranjevanje je vključeno.'}</p><button class="text-link" data-action="reset">Izbriši lokalni napredek</button></section>
  <section class="progress-card"><h2>🔊 Slovenski posnetki</h2><p id="voice-status">Govorna navodila, besede in črke so priloženi igri kot zvočne datoteke. Slovenskega glasu na napravi ni treba nameščati. Za prvi prenos posnetka je potrebna povezava.</p><button class="button button-secondary" data-action="voice">Preizkusi zvok</button><p class="small-note">Če zvoka ni, pritisnite sovico ali zvočnik, preverite glasnost predstavnosti na napravi in osvežite stran. Igra ne uporablja mikrofona ali zunanje govorne storitve za predvajanje priloženih posnetkov.</p><p class="small-note"><a href="./audio/sl/credits.md" target="_blank" rel="noopener">Izvor in licenca sintetičnega glasu</a></p></section></div>${pwaPanel()}`;
}
function pwaPanel() {
  return `<section class="progress-card pwa-panel" id="pwa-panel"><h2>📲 Namestitev na tablico</h2><p>V Chromu za Android odprite meni ⋮ → <strong>Dodaj na začetni zaslon</strong> → <strong>Namesti</strong>. Nato igro odprite z ikono sovice na začetnem zaslonu, ne iz zavihka brskalnika.</p><p>Namestitev uporablja celozaslonski način. Če ga naprava ne podpre, se igra odpre samostojno brez naslovne vrstice. Način ni zaklep tablice; sistemske poteze ostanejo na voljo.</p><p id="pwa-offline-status" role="status" aria-live="polite"></p><p class="small-note">Pred prvo uporabo brez povezave pustite stran odprto, dokler ni priprava končana. Igra in vsi slovenski posnetki se shranijo na napravo (približno 6 MB zvoka). Brisanje podatkov brskalnika ali pomanjkanje prostora lahko izbriše predpomnilnik in napredek.</p><div class="pwa-actions"><button class="button button-primary" data-action="pwa-install">📲 Namesti igro</button><button class="button button-secondary" data-action="pwa-update" hidden>↻ Posodobi igro</button><button class="button button-secondary" data-action="pwa-retry" hidden>Ponovi pripravo</button></div></section>`;
}
function updatePwaFeedback(pwa) {
  const panel=app.querySelector('#pwa-panel');
  if(!panel)return;
  const status=panel.querySelector('#pwa-offline-status');
  status.textContent=pwa.error || (pwa.offlineReady?'✓ Igra in vsi slovenski posnetki so pripravljeni za uporabo brez povezave.':!pwa.enabled?'Namestitev in uporaba brez povezave sta na voljo na objavljeni različici.':!pwa.supported?'Ta brskalnik ne podpira uporabe brez povezave. Odprite igro v posodobljenem Chromu.':'Pripravljam igro in zvok za uporabo brez povezave. Pustite stran odprto z internetno povezavo.');
  status.classList.toggle('pwa-offline-ready',pwa.offlineReady);
  const install=panel.querySelector('[data-action="pwa-install"]');
  install.hidden=pwa.installed;
  panel.querySelector('[data-action="pwa-update"]').hidden=!pwa.updateAvailable;
  panel.querySelector('[data-action="pwa-retry"]').hidden=!pwa.error;
}
function modesPage() {
  return `<div class="picture-page-heading"><h1>🎲 IGRE</h1>${owlHelp()}</div>${activityCards()}`;
}
function buildSession(mode, upper, groupIndex) {
  const cycle = ['find','match','sound','trace','memory'];
  let pool;
  if (mode==='journey') {
    let index=Number(groupIndex);
    if (!Number.isInteger(index)||index<0||index>=GROUPS.length) index=Math.max(0,GROUPS.findIndex(g=>!g.letters.every(l=>state.letters[l]?.completed)));
    if (!groupUnlocked(state,GROUPS,index)) {
      const openIndex = GROUPS.findIndex((g,i)=>groupUnlocked(state,GROUPS,i)&&!g.letters.every(l=>state.letters[l]?.completed));
      const nextIndex = Math.max(0,openIndex);
      dialog('🔒', '<div class="picture-dialog-scene" aria-hidden="true">🌱 → 🌳</div>', [{label:'▶ IGRAJ',ariaLabel:'Igraj odklenjeni kotiček',run:(_,close)=>{close();buildSession('journey',null,nextIndex);}},{label:'✓',ariaLabel:'Zapri pojasnilo',run:(_,close)=>close()}]);
      trySpeak('Ta kotiček je še zaklenjen. Najprej dokončaj prejšnji kotiček. Pritisni trikotnik, da nadaljujeva.');
      return;
    }
    pool=GROUPS[index].letters.map(u=>LETTERS.find(l=>l.upper===u));
  } else if (upper) { pool=Array(5).fill(LETTERS.find(l=>l.upper===upper)); }
  else { pool=[...LETTERS].sort((a,b)=>(state.letters[a.upper]?.completed||0)-(state.letters[b.upper]?.completed||0)).slice(0,5); }
  if (pool.some(l=>!l)) return;
  session={mode, index:0, tasks:pool.map((letter,i)=>({letter,mode:MODES.some(m=>m.id===mode)?mode:cycle[i]})), results:[], finished:false};
  pendingResult=null;
  navigate('play');
}
function playPage() {
  if (!session) return `<div class="empty-state">${owlSvg('empty-owl')}<h1>IGRAVA SE!</h1><button class="button button-primary play-button" data-start="journey" aria-label="Začni igro"><span class="play-symbol" aria-hidden="true">▶</span> IGRAJ</button></div>`;
  if(session.finished) return resultPage();
  const task=session.tasks[session.index];
  const mode=MODES.find(m=>m.id===task.mode);
  return `<div class="play-layout"><div class="play-topbar"><button class="back-button picture-back" data-action="leave" aria-label="Nazaj domov">${icons.home}</button><div class="round-progress" aria-label="${mode.title}. Naloga ${session.index+1} od 5">${session.tasks.map((_,i)=>`<span class="round-dot ${i<session.index?'is-done':''} ${i===session.index?'is-current':''}" aria-hidden="true">${i<session.index?'★':i+1}</span>`).join('')}</div>${owlHelp('round')}</div><div class="play-card"><div class="game-host" id="game-host"></div><div class="feedback-banner" id="round-feedback" aria-live="polite"></div></div></div>`;
}
function resultPage() {
  const sticker=pendingResult;
  return `<section class="result-card picture-result"><h1>BRAVO! 🌟</h1><div class="reward-sticker" role="img" aria-label="${sticker?`Nova nalepka: ${sticker.name}`:'Vse nalepke so že zbrane'}" style="--sticker-color:${sticker?.color||'#fff0c2'}">${sticker?.emoji||'🦉'}</div><div class="result-letters" aria-label="Raziskane črke">${[...new Set(session.tasks.map(t=>t.letter.upper))].map(u=>`<span>${u}</span>`).join('')}</div><div class="dialog-actions"><button class="button button-primary" data-nav="stickers" aria-label="Odpri album nalepk"><span aria-hidden="true">🌟</span> NALEPKE</button><button class="button button-secondary" data-nav="home" aria-label="Nazaj domov"><span aria-hidden="true">🏠</span> DOMOV</button></div>${owlHelp('result')}</section>`;
}
function roundInstruction(task) {
  const {mode,letter}=task;
  if(mode==='find'||mode==='sound') return `Katera črka se sliši na začetku besede ${letter.word}? ${letter.word}.`;
  if(mode==='match') return `Poišči sliko, katere beseda se začne na črko ${letter.upper}.`;
  if(mode==='trace') return `S prstom sledi obliki črke ${letter.upper}. Začni pri rdeči pikici. Pokaže ti ročica.${['Č','Š','Ž'].includes(letter.upper)?' Ne pozabi na strešico.':''}`;
  return levelFor(state,letter.upper)===1?'Obrni kartice in poišči pare enakih velikih črk.':'Obrni kartice in poišči pare velikih in malih črk.';
}
function showRoundFeedback(index) {
  const feedback=document.querySelector('#round-feedback');
  if(!feedback)return;
  feedback.innerHTML=`<span class="feedback-star" role="img" aria-label="Pravilno">🌟</span><div class="next-step-guide"><span class="next-hand" aria-hidden="true">👉</span><button class="button button-primary" data-action="next" aria-label="${index===4?'Prejmi nalepko':'Naslednja naloga'}"><span>${index===4?'🎁 NALEPKA':'NAPREJ'}</span><span class="next-arrow" aria-hidden="true">→</span></button></div>`;
}
function mountRound() {
  if(!session||session.finished) return;
  const activeSession=session;
  const index=session.index;
  const task=session.tasks[index];
  game=mountGame(document.querySelector('#game-host'),{mode:task.mode,letter:task.letter,letters:LETTERS,level:levelFor(state,task.letter.upper),onSpeak:trySpeak,onTone:playTone,onComplete(result){
    if(session!==activeSession || session.index!==index || session.results[index]) return;
    session.results[index]=result;
    const normalizedAttempts = Math.max(1, Math.ceil(result.attempts / Math.max(1, result.correct || 1)));
    state=recordRound(state,task.letter.upper,task.mode,normalizedAttempts); persist();
    showRoundFeedback(index);
    trySpeak(`${task.letter.word}. Bravo! Pritisni puščico${index===4?' za nalepko':''}.`);
    document.querySelector('[data-action="next"]')?.focus({preventScroll:true});
  }});
  if(session.results[index]) {
    game.destroy();game=null;
    document.querySelector('#game-host').innerHTML='<div class="empty-state"><span role="img" aria-label="Naloga je že opravljena">🌟</span></div>';
    showRoundFeedback(index);
  } else trySpeak(roundInstruction(task));
}
function trySpeak(text) {
  if(state.muted) return;
  speak(text);
}
const spokenModeHelp = {
  find: 'Poglej sliko. Poslušaj besedo. Nato pritisni črko, s katero se beseda začne.',
  match: 'Poglej črko. Pritisni sliko, katere ime se začne s to črko.',
  sound: 'Poslušaj besedo. Pritisni črko, s katero se začne. Zvočnik ponovi besedo.',
  trace: 'S prstom sledi veliki črki. Ročica in rdeča pikica pokažeta, kje začneš.',
  memory: 'Obrni dve kartici. Poišči enaki črki. Nato poišči še druge pare.',
};
function pageInstruction(context) {
  const route=location.hash.slice(1)||'home';
  if(context==='round'&&session&&!session.finished) return session.results[session.index]?'Bravo! Pritisni oranžno puščico za naprej.':roundInstruction(session.tasks[session.index]);
  if(context==='result') return 'Bravo! Pritisni zvezdico za nalepke ali hiško za domov.';
  if(route==='letters') return 'Izberi črko s sliko. Dotakni se kartice in začniva.';
  if(route==='stickers') return 'To so tvoje nalepke. Pritisni veliki trikotnik in odigraj igro za novo nalepko.';
  return 'Živjo! Pritisni veliki oranžni trikotnik in začniva. Spodaj lahko izbereš tudi svojo igro.';
}
function updateSoundButton() {
  const button=app.querySelector('[data-action="mute"]');
  if(!button)return;
  button.innerHTML=icons[state.muted?'muted':'sound'];
  button.setAttribute('aria-label',state.muted?'Vklopi zvok':'Izklopi zvok');
  button.setAttribute('aria-pressed',String(!state.muted));
}
function updateAudioFeedback(playback) {
  const hint = playback.state==='blocked' ? 'Pritisni sovico za predvajanje zvoka.'
    : playback.state==='error' ? 'Posnetek se ni naložil. Preverite povezavo in ponovno pritisnite sovico.'
    : 'Sovica, pokaži in povej, kaj naj naredim';
  for(const button of app.querySelectorAll('.owl-help')) {
    button.dataset.audioState=playback.state;
    button.setAttribute('aria-label',hint);
    button.title=hint;
    const icon=button.querySelector('[data-voice-icon]');
    if(icon)icon.textContent=({loading:'⌛',blocked:'👆',error:'↻',muted:'🔇'})[playback.state]||'🔊';
  }
  const status=app.querySelector('#audio-playback-status');
  if(status)status.textContent=['error','blocked'].includes(playback.state)?hint:'';
}
function explain(button) {
  const context=button.dataset.help;
  app.querySelectorAll('.is-explained').forEach(el=>el.classList.remove('is-explained'));
  const route=location.hash.slice(1)||'home';
  const pageTarget=route==='play'
    ? app.querySelector('[data-action="next"]') || app.querySelector('.game-options, .game-memory-grid, .game-trace-wrap')
    : app.querySelector(route==='letters'?'.letter-tile':'.play-button');
  const highlight=button.closest('.activity-choice') || pageTarget;
  highlight?.classList.add('is-explained');
  if(state.muted){state={...state,muted:false};setMuted(false);persist();updateSoundButton();}
  if(!hasBundledAudio()) {
    dialog('🔇', '<p>Predvajanje zvoka ni na voljo. Pomaga naj odrasli.</p>', [{label:'🔒',ariaLabel:'Odpri kotiček za odrasle',run:(_,close)=>{close();parentsGate();}},{label:'✓',ariaLabel:'Zapri',run:(_,close)=>close()}]);
    return;
  }
  trySpeak(spokenModeHelp[context] || pageInstruction(context));
}
function render() {
  game?.destroy(); game=null; stopAudio();
  const route=(location.hash.slice(1)||'home').split('?')[0];
  const pages={home,letters:lettersPage,stickers:stickersPage,parents:parentsPage,modes:modesPage,play:playPage};
  const active=pages[route]?route:'home';
  app.innerHTML=`<a class="skip-link" href="#main-content">Preskoči na vsebino</a><div class="app-shell">${header(active)}<main class="page-content" id="main-content" tabindex="-1">${pages[active]()}</main><div class="sr-only" id="audio-playback-status" role="status" aria-live="polite"></div>${saveFailed?'<div class="storage-warning" role="status"><span aria-hidden="true">⚠</span><span class="sr-only">Napredka ni mogoče shraniti. Ostane le do zaprtja strani.</span><button data-action="parents" aria-label="Pojasnilo shranjevanja za odrasle">🔒</button></div>':''}</div>`;
  if(active==='play'&&session&&!session.finished) mountRound();
  updateAudioFeedback(audioStatus());
  updatePwaFeedback(pwaStatus());
  document.title=active==='home'?'Sovičin črkovni vrtec':`${{letters:'Vse črke',stickers:'Moj album',parents:'Za odrasle',play:'Igrava se',modes:'Igre'}[active]} · Sovičin vrtec`;
}
function nextRound() {
  if(!session?.results[session.index]) return;
  if(session.index===4) {
    if(session.finished) return;
    const result=finishSession(state,STICKERS);state=result.state;pendingResult=result.sticker;session.finished=true;persist();
  } else session.index++;
  render();
  if(session?.finished) { playTone('complete'); trySpeak(`Bravo! ${pendingResult?'Nova nalepka.':'Vse nalepke so zbrane.'} Pritisni zvezdico za album.`); }
}
let closeDialog = null;
function dialog(title, body, actions) {
  closeDialog?.();
  const previous=document.activeElement;
  const backdrop=document.createElement('div');backdrop.className='dialog-backdrop';
  backdrop.innerHTML=`<section class="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><button class="icon-button dialog-close" data-dialog-close aria-label="Zapri">×</button><h2 id="dialog-title">${title}</h2><div>${body}</div><div class="dialog-actions">${actions.map((a,i)=>`<button class="button ${i===0?'button-primary':'button-secondary'}" data-dialog-index="${i}"${a.ariaLabel?` aria-label="${a.ariaLabel}"`:''}>${a.label}</button>`).join('')}</div></section>`;
  document.body.append(backdrop);
  function close(){backdrop.remove();document.removeEventListener('keydown',keydown);previous?.focus?.();closeDialog=null;}
  function keydown(e){if(e.key==='Escape')close();if(e.key==='Tab'){const buttons=[...backdrop.querySelectorAll('button,input')];const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  document.addEventListener('keydown',keydown);
  backdrop.addEventListener('click',e=>{if(e.target===backdrop||e.target.closest('[data-dialog-close]'))close();const b=e.target.closest('[data-dialog-index]');if(b){const action=actions[Number(b.dataset.dialogIndex)];action.run?.(backdrop,close);}});
  closeDialog=close;backdrop.querySelector('input, [data-dialog-index]')?.focus();
}
function showMessage(title,body) { dialog(title,`<p>${body}</p>`,[{label:'✓',ariaLabel:'Zapri',run:(_,close)=>close()}]); }
function parentsGate() {
  const a=6+Math.floor(Math.random()*4), b=3+Math.floor(Math.random()*4);
  dialog('Kotiček za odrasle',`<p>Ta pregled je namenjen odraslim. Za nadaljevanje izračunajte:</p><label class="gate-label" for="gate-answer">${a} + ${b} = ?</label><input id="gate-answer" type="number" inputmode="numeric" autocomplete="off" placeholder="Odgovor"><p class="gate-error" role="status"></p>`,[{label:'Odpri pregled',run:(el,close)=>{if(Number(el.querySelector('input').value)===a+b){close();navigate('parents');}else{el.querySelector('.gate-error').textContent='Poskusite še enkrat.';el.querySelector('input').focus();}}},{label:'Nazaj k igri',run:(_,close)=>close()}]);
}
app.addEventListener('pointerdown',()=>unlockAudio(),{capture:true,passive:true});
app.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')unlockAudio();},{capture:true});
app.addEventListener('click',event=>{
  unlockAudio();
  if(event.target.closest('.skip-link')){event.preventDefault();document.querySelector('#main-content')?.focus();return;}
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.help){explain(button);return;}
  if(button.dataset.nav){navigate(button.dataset.nav);return;}
  if(button.dataset.start){playTone('tap');buildSession(button.dataset.start,null,button.dataset.group);return;}
  if(button.dataset.letter){buildSession('mixed',button.dataset.letter);return;}
  switch(button.dataset.action){
    case 'mute': state={...state,muted:!state.muted};setMuted(state.muted);persist();updateSoundButton();if(!state.muted)playTone('tap');break;
    case 'parents': parentsGate();break;
    case 'pwa-install':installPwa().then(result=>{if(result.outcome==='unavailable')showMessage('Namesti igro','V Chromu za Android izberite meni ⋮ → Dodaj na začetni zaslon → Namesti. Če je igra že nameščena, jo odprite z ikono na začetnem zaslonu.');});break;
    case 'pwa-update':dialog('Posodobim igro?', '<p>Igra se bo znova odprla. Shranjeni napredek in nalepke ostanejo, nedokončani krog pa se prekine.</p>',[{label:'Posodobi',run:(_,close)=>{close();applyPwaUpdate();}},{label:'Pozneje',run:(_,close)=>close()}]);break;
    case 'pwa-retry':refreshPwa();break;
    case 'next':nextRound();break;
    case 'leave':dialog('ODMOR?', '<div class="picture-dialog-scene" aria-hidden="true">🦉</div>',[{label:'▶ IGRAJ',ariaLabel:'Nadaljuj igro',run:(_,close)=>close()},{label:'🏠 DOMOV',ariaLabel:'Končaj krog in pojdi domov',run:(_,close)=>{close();session=null;navigate('home');}}]);trySpeak('Pritisni trikotnik za nadaljevanje ali hiško za domov.');break;
    case 'voice':if(state.muted){state={...state,muted:false};setMuted(false);persist();updateSoundButton();}trySpeak('Živjo! Jaz sem sovica. Skupaj raziskujva črke.');break;
    case 'reset':dialog('Izbrišem ves napredek?', '<p>Izbrisane bodo vse raziskane črke in zbrane nalepke v tem brskalniku. Tega ni mogoče razveljaviti.</p>',[{label:'Ne, ohrani napredek',run:(_,close)=>close()},{label:'Da, izbriši',run:(_,close)=>{state=freshState();session=null;setMuted(false);persist();close();render();}}]);break;
  }
});
window.addEventListener('hashchange',()=>{closeDialog?.();render();window.scrollTo({top:0,behavior:'instant'});if(['letters','stickers','modes'].includes(location.hash.slice(1)))trySpeak(pageInstruction('page'));});
window.addEventListener('pagehide',()=>{game?.destroy();stopAudio();});
onAudioState(updateAudioFeedback);
onPwaState(updatePwaFeedback);
render();
initPwa();
