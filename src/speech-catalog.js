import { LETTERS } from './content.js';

const fixed = [
  ['home-help', 'Živjo! Pritisni veliki oranžni trikotnik in začniva. Spodaj lahko izbereš tudi svojo igro.'],
  ['letters-help', 'Izberi črko s sliko. Dotakni se kartice in začniva.'],
  ['stickers-help', 'To so tvoje nalepke. Pritisni veliki trikotnik in odigraj igro za novo nalepko.'],
  ['result-help', 'Bravo! Pritisni zvezdico za nalepke ali hiško za domov.'],
  ['next-help', 'Bravo! Pritisni oranžno puščico za naprej.'],
  ['locked-help', 'Ta kotiček je še zaklenjen. Najprej dokončaj prejšnji kotiček. Pritisni trikotnik, da nadaljujeva.'],
  ['mode-find', 'Poglej sliko. Poslušaj besedo. Nato pritisni črko, s katero se beseda začne.'],
  ['mode-match', 'Poglej črko. Pritisni sliko, katere ime se začne s to črko.'],
  ['mode-sound', 'Poslušaj besedo. Pritisni črko, s katero se začne. Zvočnik ponovi besedo.'],
  ['mode-trace', 'S prstom sledi veliki črki. Ročica in rdeča pikica pokažeta, kje začneš.'],
  ['mode-memory', 'Obrni dve kartici. Poišči enaki črki. Nato poišči še druge pare.'],
  ['memory-upper', 'Obrni kartice in poišči pare enakih velikih črk.'],
  ['memory-mixed', 'Obrni kartice in poišči pare velikih in malih črk.'],
  ['memory-retry', 'Skoraj. Poišči še enkrat.'],
  ['memory-hint', 'Poglej, sovica ti pomaga. Ti dve kartici sta par.'],
  ['choice-retry', 'Skoraj. Poskusi še enkrat.'],
  ['trace-caron', 'Ne pozabi še na strešico na vrhu črke.'],
  ['trace-outside', 'Poskusi več časa slediti črki in manj risati zunaj nje.'],
  ['trace-more', 'Dobro ti gre! Poskusi še enkrat prekriti več delov črke.'],
  ['finish-new', 'Bravo! Nova nalepka. Pritisni zvezdico za album.'],
  ['finish-full', 'Bravo! Vse nalepke so zbrane. Pritisni zvezdico za album.'],
  ['leave-help', 'Pritisni trikotnik za nadaljevanje ali hiško za domov.'],
  ['voice-test', 'Živjo! Jaz sem sovica. Skupaj raziskujva črke.'],
];

export const letterId = upper => ({ Č: 'c-caron', Š: 's-caron', Ž: 'z-caron' }[upper] || upper.toLowerCase());

/** Every spoken phrase is generated in advance; browsers only play local MP3 files. */
export const SPEECH_CLIPS = [
  ...fixed.map(([id, text]) => ({ id, text })),
  ...LETTERS.flatMap(letter => {
    const id = letterId(letter.upper);
    return [
      { id: `word-${id}`, text: letter.word },
      { id: `letter-${id}`, text: letter.upper, spokenText: `Črka ${letter.upper}.` },
      { id: `find-${id}`, text: `Katera črka se sliši na začetku besede ${letter.word}? ${letter.word}.` },
      { id: `match-${id}`, text: `Poišči sliko, katere beseda se začne na črko ${letter.upper}.` },
      { id: `trace-${id}`, text: `S prstom sledi obliki črke ${letter.upper}. Začni pri rdeči pikici. Pokaže ti ročica.${['Č', 'Š', 'Ž'].includes(letter.upper) ? ' Ne pozabi na strešico.' : ''}` },
      { id: `hint-letter-${id}`, text: `Poglej, sovica ti pomaga. Izberi črko ${letter.upper}.` },
      { id: `hint-picture-${id}`, text: `Poglej, sovica ti pomaga. Pritisni sliko: ${letter.word}.` },
      { id: `correct-${id}`, text: `${letter.word}. Bravo! Pritisni puščico.` },
      { id: `reward-${id}`, text: `${letter.word}. Bravo! Pritisni puščico za nalepko.` },
    ];
  }),
];

const normalize = text => String(text).normalize('NFC').trim().replace(/\s+/g, ' ');
const clipsByText = new Map(SPEECH_CLIPS.map(clip => [normalize(clip.text), clip]));
export function speechClipFor(text) {
  return typeof text === 'string' ? clipsByText.get(normalize(text)) || null : null;
}
export function recordingUrl(id, base = import.meta.env?.BASE_URL || './') {
  return `${base}audio/sl/${id}.mp3`;
}
