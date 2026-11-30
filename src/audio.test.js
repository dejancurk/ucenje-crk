import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speak, hasSlovenianVoice, setMuted, isMuted, playTone } from './audio.js';
test('audio is safe with unsupported browser APIs',()=>{
  setMuted(false);
  assert.equal(hasSlovenianVoice(),false);assert.equal(speak('Živjo'),false);assert.equal(playTone('success'),false);
});
test('speech refuses foreign voices and respects mute',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'speechSynthesis');
  const utterance=Object.getOwnPropertyDescriptor(globalThis,'SpeechSynthesisUtterance');
  const spoken=[];
  let voices=[{lang:'en-US'}];
  try{
    globalThis.speechSynthesis={getVoices:()=>voices,addEventListener(){},cancel(){},speak(value){spoken.push(value);}};
    globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
    assert.equal(speak('Žaba'),false);
    voices=[{lang:'sl-SI',name:'Slovenščina'}];
    assert.equal(hasSlovenianVoice(),true);assert.equal(speak('Žaba'),true);assert.equal(spoken[0].lang,'sl-SI');assert.equal(spoken[0].rate,0.75);
    setMuted(true);assert.equal(isMuted(),true);assert.equal(speak('Žaba'),false);assert.equal(playTone('tap'),false);
    assert.equal(spoken.length,1);
  }finally{
    if(original)Object.defineProperty(globalThis,'speechSynthesis',original);else delete globalThis.speechSynthesis;
    if(utterance)Object.defineProperty(globalThis,'SpeechSynthesisUtterance',utterance);else delete globalThis.SpeechSynthesisUtterance;
    setMuted(false);
  }
});
