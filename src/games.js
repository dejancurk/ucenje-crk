const ALPHABET = ['A', 'B', 'C', 'Č', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'Š', 'T', 'U', 'V', 'Z', 'Ž'];

const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function chooseLetters(target, letters, count) {
  const usable = Array.isArray(letters) ? letters.filter((item) => item?.upper && item.upper !== target.upper) : [];
  const ordered = ALPHABET.map((upper) => usable.find((item) => item.upper === upper)).filter(Boolean);
  // Nearby letters make a useful, child-friendly challenge; fall back to the supplied set.
  const index = ALPHABET.indexOf(target.upper);
  const nearby = [1, -1, 2, -2, 3, -3].map((offset) => ordered.find((item) => item.upper === ALPHABET[(index + offset + ALPHABET.length) % ALPHABET.length])).filter(Boolean);
  const pool = [...new Set([...nearby, ...ordered])];
  const options = [target];
  for (const item of pool) {
    if (options.length >= count) break;
    if (!options.some((option) => option.upper === item.upper)) options.push(item);
  }
  return options.sort(() => Math.random() - 0.5);
}

function getTarget(options) {
  if (options.letter?.upper) return options.letter;
  const supplied = Array.isArray(options.letters) ? options.letters : [];
  return supplied[0] || { upper: 'A', lower: 'a', word: 'avto', emoji: '🚗' };
}

export function mountGame(container, options = {}) {
  if (!container) throw new TypeError('mountGame requires a container');
  const mode = options.mode || 'find';
  const target = getTarget(options);
  const level = Math.max(1, Math.min(3, Number(options.level) || 1));
  const controller = new AbortController();
  const signal = controller.signal;
  let attempts = 0;
  let completed = false;
  let destroyed = false;
  const wrongCounts = new Map();
  let releasePointer = null;

  const speak = (text) => options.onSpeak?.(text);
  const tone = (kind) => options.onTone?.(kind);
  const complete = (correct = 1) => {
    if (completed || destroyed) return;
    completed = true;
    tone('success');
    options.onComplete?.({ correct, attempts, letter: target.upper });
  };
  const status = (message, kind = '', accessibleMessage = message) => {
    const element = container.querySelector('.game-status');
    if (element) {
      element.textContent = message;
      element.className = `game-status${kind ? ` is-${kind}` : ''}`;
      element.setAttribute('aria-label', accessibleMessage);
    }
  };

  const heading = mode === 'find' ? 'POIŠČI ČRKO' : mode === 'sound' ? 'POSLUŠAJ' : mode === 'memory' ? '🂠 🂠' : target.upper;
  const headingLabel = mode === 'memory' ? 'Igra spomina' : heading;
  const header = `<div class="game-heading"><h2 aria-label="${escapeHTML(headingLabel)}">${escapeHTML(heading)}</h2></div>`;
  if (mode === 'memory') {
    const items = chooseLetters(target, options.letters, 3);
    const uppercaseOnly = level === 1;
    const cards = [...items.map((item, pair) => ({ item, face: item.upper, pair })), ...items.map((item, pair) => ({ item, face: uppercaseOnly ? item.upper : item.lower, pair }))].sort(() => Math.random() - 0.5);
    let open = [];
    const matched = new Set();
    let misses = 0;
    container.innerHTML = `${header}<p class="game-instruction">POIŠČI PAR</p><div class="game-memory-grid" role="group" aria-label="Šest kartic za spomin">${cards.map((card, index) => `<button class="game-memory-card${index === 0 ? ' is-first-hint' : ''}" type="button" data-card="${index}" data-pair="${card.pair}" aria-label="Skrita kartica ${index + 1}" aria-pressed="false"><span aria-hidden="true">?</span>${index === 0 ? '<span class="game-pointing-hand" aria-hidden="true">👇</span>' : ''}</button>`).join('')}</div><p class="game-status" role="status" aria-live="polite"></p>`;
    const buttons = [...container.querySelectorAll('[data-card]')];
    buttons.forEach((button) => button.addEventListener('click', () => {
      if (completed || button.disabled || open.includes(button)) return;
      // A mismatched pair stays up until the child makes another choice.
      if (open.length === 0) buttons.forEach((candidate) => {
        if (candidate.classList.contains('is-revealed') && !candidate.classList.contains('is-matched')) {
          candidate.classList.remove('is-revealed');
          candidate.setAttribute('aria-pressed', 'false');
          candidate.setAttribute('aria-label', `Skrita kartica ${Number(candidate.dataset.card) + 1}`);
          candidate.innerHTML = '<span aria-hidden="true">?</span>';
        }
      });
      buttons.forEach((candidate) => candidate.classList.remove('is-suggested'));
      buttons.forEach((candidate) => {
        candidate.classList.remove('is-first-hint');
        candidate.querySelector('.game-pointing-hand')?.remove();
      });
      tone('tap');
      const card = cards[Number(button.dataset.card)];
      button.classList.add('is-revealed');
      button.setAttribute('aria-pressed', 'true');
      button.setAttribute('aria-label', `Kartica ${Number(button.dataset.card) + 1}: ${card.face}`);
      button.innerHTML = `<span>${escapeHTML(card.face)}</span>`;
      open.push(button);
      if (open.length < 2) return;
      attempts += 1;
      const [first, second] = open;
      if (first.dataset.pair === second.dataset.pair) {
        first.classList.add('is-matched');
        second.classList.add('is-matched');
        first.setAttribute('aria-label', `Ujemajoči se par: ${cards[Number(first.dataset.card)].face}`);
        second.setAttribute('aria-label', `Ujemajoči se par: ${cards[Number(second.dataset.card)].face}`);
        first.disabled = true;
        second.disabled = true;
        matched.add(first.dataset.pair);
        open = [];
        status('✓ PAR!', 'success', 'To je pravi par.');
        if (matched.size < 3) tone('success');
        if (matched.size === 3) complete(3);
      } else {
        misses += 1;
        status('👀 ŠE', 'hint', 'Skoraj. Poskusi še enkrat.');
        speak('Skoraj. Poišči še enkrat.');
        if (misses % 3 === 0) {
          const suggestedPair = cards.find(candidate => !matched.has(String(candidate.pair)))?.pair;
          if (suggestedPair !== undefined) {
            buttons.filter((candidate) => candidate.dataset.pair === String(suggestedPair)).forEach((candidate) => candidate.classList.add('is-suggested'));
            buttons.filter((candidate) => candidate.dataset.pair === String(suggestedPair)).forEach((candidate) => {
              candidate.insertAdjacentHTML('beforeend', '<span class="game-pointing-hand" aria-hidden="true">👇</span>');
            });
            status('👇 PAR!', 'hint', 'Poglej, sovica ti pomaga. Ti dve kartici sta par.');
            speak('Poglej, sovica ti pomaga. Ti dve kartici sta par.');
          }
        }
        open = [];
      }
    }, { signal }));
    return { destroy() { if (destroyed) return; destroyed = true; controller.abort(); container.replaceChildren(); } };
  }

  if (mode === 'trace') {
    container.innerHTML = `${header}<p class="game-instruction">SLEDI ČRKI</p><p class="game-accessible-hint">S tipkovnico uporabi puščične tipke, ko je polje izbrano.</p><div class="game-trace-wrap"><canvas class="game-trace-canvas" tabindex="0" aria-label="Polje za sledenje črki ${escapeHTML(target.upper)}" role="img"></canvas></div><div class="game-trace-actions"><button class="game-button game-clear" type="button" aria-label="Poskusi znova">↻ ZNOVA</button><button class="game-button game-hint" type="button" aria-label="Skrij namig" aria-pressed="true">👁 NAMIG</button></div><p class="game-status" role="status" aria-live="polite"></p>`;
    const canvas = container.querySelector('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const width = 600;
    const height = 400;
    canvas.width = width;
    canvas.height = height;
    const reference = document.createElement('canvas');
    reference.width = width;
    reference.height = height;
    const ref = reference.getContext('2d', { willReadFrequently: true });
    const isWide = ['I', 'J', 'L', 'T'].includes(target.upper);
    const fontSize = target.upper === 'Ž' || target.upper === 'Š' || target.upper === 'Č' ? 260 : 290;
    ref.clearRect(0, 0, width, height);
    ref.font = `700 ${fontSize}px "Arial", sans-serif`;
    ref.textAlign = 'center';
    ref.textBaseline = 'middle';
    ref.fillStyle = '#000';
    ref.fillText(target.upper, width / 2, isWide ? 210 : 205, 500);
    const pixels = ref.getImageData(0, 0, width, height).data;
    const mask = new Uint8Array(width * height);
    let total = 0;
    let minY = height;
    for (let i = 0; i < mask.length; i += 1) {
      if (pixels[i * 4 + 3] > 40) { mask[i] = 1; total += 1; minY = Math.min(minY, Math.floor(i / width)); }
    }
    const caronMask = new Uint8Array(width * height);
    let caronTotal = 0;
    if (['Č', 'Š', 'Ž'].includes(target.upper)) {
      const caronBottom = minY + Math.floor(fontSize * 0.18);
      for (let y = minY; y < Math.min(height, caronBottom); y += 1) for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        if (mask[index]) { caronMask[index] = 1; caronTotal += 1; }
      }
    }
    let startPoint = { x: width / 2, y: minY };
    for (let y = minY; y < height; y += 1) {
      let runStart = -1;
      for (let x = 0; x <= width; x += 1) {
        if (x < width && mask[y * width + x]) {
          if (runStart < 0) runStart = x;
        } else if (runStart >= 0) {
          startPoint = { x: (runStart + x - 1) / 2, y };
          break;
        }
      }
      if (startPoint.y === y) break;
    }
    const startGuide = document.createElement('div');
    startGuide.className = 'game-trace-start';
    startGuide.setAttribute('aria-hidden', 'true');
    startGuide.innerHTML = '<span class="game-trace-start-dot"></span><span class="game-trace-start-hand">👇</span><span class="game-trace-start-label">TUKAJ</span>';
    startGuide.style.left = `${startPoint.x / width * 100}%`;
    startGuide.style.top = `${startPoint.y / height * 100}%`;
    container.querySelector('.game-trace-wrap').append(startGuide);
    let visibleHint = true;
    let drawing = false;
    let keyboardPoint = { x: 85, y: 205 };
    let keyboardAttempt = false;
    let traceAttempts = 1;
    let activePointerId = null;
    let path = [];
    let covered = new Uint8Array(width * height);
    let strokeSamples = 0;
    let nearGlyphSamples = 0;
    const spokenTraceFeedback = new Set();
    const draw = () => {
      context.clearRect(0, 0, width, height);
      if (visibleHint) {
        context.fillStyle = '#f3e8d9';
        context.font = `700 ${fontSize}px "Arial", sans-serif`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(target.upper, width / 2, isWide ? 210 : 205, 500);
      }
      if (path.length) {
        context.strokeStyle = '#e86f55';
        context.lineWidth = 27;
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.beginPath();
        let start = true;
        path.forEach((point) => {
          if (!point) { start = true; return; }
          if (start) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
          start = false;
        });
        context.stroke();
      }
    };
    const pointFromEvent = (event) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) * width / rect.width, y: (event.clientY - rect.top) * height / rect.height };
    };
    const coverSegment = (a, b) => {
      const dx = b.x - a.x; const dy = b.y - a.y;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
      for (let s = 0; s <= steps; s += 1) {
        const x = a.x + dx * s / steps; const y = a.y + dy * s / steps;
        strokeSamples += 1;
        let nearGlyph = false;
        for (let oy = -24; oy <= 24 && !nearGlyph; oy += 4) for (let ox = -24; ox <= 24; ox += 4) {
          if (ox * ox + oy * oy > 24 * 24) continue;
          const px = Math.round(x + ox); const py = Math.round(y + oy);
          if (px >= 0 && px < width && py >= 0 && py < height && mask[py * width + px]) { nearGlyph = true; break; }
        }
        if (nearGlyph) nearGlyphSamples += 1;
        for (let oy = -17; oy <= 17; oy += 1) for (let ox = -17; ox <= 17; ox += 1) {
          if (ox * ox + oy * oy > 17 * 17) continue;
          const px = Math.round(x + ox); const py = Math.round(y + oy);
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = py * width + px;
            if (mask[idx]) covered[idx] = 1;
          }
        }
      }
    };
    const validate = () => {
      if (path.length < 2) return;
      let length = 0;
      for (let i = 1; i < path.length; i += 1) {
        if (path[i] && path[i - 1]) length += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
      }
      let hit = 0;
      let caronHit = 0;
      for (let i = 0; i < mask.length; i += 1) if (mask[i] && covered[i]) hit += 1;
      for (let i = 0; i < caronMask.length; i += 1) if (caronMask[i] && covered[i]) caronHit += 1;
      const coverage = total ? hit / total : 0;
      const strokeRatio = strokeSamples ? nearGlyphSamples / strokeSamples : 0;
      const caronCoverage = caronTotal ? caronHit / caronTotal : (['Č', 'Š', 'Ž'].includes(target.upper) ? 0 : 1);
      if (length >= 100 && coverage >= 0.60 && strokeRatio >= 0.65 && caronCoverage >= 0.5) {
        attempts = traceAttempts;
        complete();
        status('✓ SUPER!', 'success', 'Čudovito sledenje. Črka je uspela.');
      } else if (length >= 100) {
        const message = caronCoverage < 0.5 ? 'Ne pozabi še na strešico na vrhu črke.' : strokeRatio < 0.65 ? 'Poskusi več časa slediti črki in manj risati zunaj nje.' : 'Dobro ti gre! Poskusi še enkrat prekriti več delov črke.';
        const childMessage = caronCoverage < 0.5 ? '👀 STREŠICA' : strokeRatio < 0.65 ? '👀 SLEDI ČRKI' : '👀 ŠE MALO';
        status(childMessage, 'hint', message);
        if (!spokenTraceFeedback.has(message)) {
          speak(message);
          spokenTraceFeedback.add(message);
        }
      }
    };
    canvas.addEventListener('pointerdown', (event) => {
      if (completed || activePointerId !== null) return;
      event.preventDefault();
      drawing = true;
      startGuide.classList.add('is-started');
      activePointerId = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      releasePointer = () => { if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); };
      const point = pointFromEvent(event);
      if (path.length) path.push(null);
      path.push(point); coverSegment(point, point); draw();
    }, { signal });
    canvas.addEventListener('pointermove', (event) => {
      if (!drawing || event.pointerId !== activePointerId) return;
      const point = pointFromEvent(event);
      coverSegment(path[path.length - 1], point);
      path.push(point); draw();
    }, { signal });
    const finishStroke = (event) => { if (!drawing || event.pointerId !== activePointerId) return; drawing = false; activePointerId = null; releasePointer?.(); releasePointer = null; validate(); };
    canvas.addEventListener('pointerup', finishStroke, { signal });
    canvas.addEventListener('pointercancel', finishStroke, { signal });
    canvas.addEventListener('keydown', (event) => {
      const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
      if (!delta || completed) return;
      event.preventDefault();
      if (!keyboardAttempt) {
        keyboardAttempt = true;
        startGuide.classList.add('is-started');
        if (path.length) path.push(null);
        path.push(keyboardPoint);
      }
      const next = { x: Math.max(0, Math.min(width, keyboardPoint.x + delta[0])), y: Math.max(0, Math.min(height, keyboardPoint.y + delta[1])) };
      coverSegment(keyboardPoint, next);
      path.push(next);
      keyboardPoint = next;
      draw();
      validate();
    }, { signal });
    container.querySelector('.game-clear').addEventListener('click', () => {
      path = []; covered = new Uint8Array(width * height); keyboardPoint = { x: 85, y: 205 }; keyboardAttempt = false; traceAttempts += 1; strokeSamples = 0; nearGlyphSamples = 0; spokenTraceFeedback.clear(); startGuide.classList.remove('is-started'); draw();
      if (!completed) status('');
    }, { signal });
    container.querySelector('.game-hint').addEventListener('click', () => {
      visibleHint = !visibleHint;
      container.querySelector('.game-hint').setAttribute('aria-label', visibleHint ? 'Skrij namig' : 'Pokaži namig');
      container.querySelector('.game-hint').setAttribute('aria-pressed', String(visibleHint));
      draw();
    }, { signal });
    draw();
    return { destroy() { if (destroyed) return; destroyed = true; releasePointer?.(); controller.abort(); container.replaceChildren(); } };
  }

  if (!['find', 'match', 'sound'].includes(mode)) throw new Error(`Unknown game mode: ${mode}`);
  const choiceCount = [3, 4, 5][level - 1];
  const items = chooseLetters(target, options.letters, choiceCount);
  const isPicture = mode === 'match';
  const prompt = mode === 'find'
    ? `<div class="game-word-card"><span class="game-picture" aria-hidden="true">${escapeHTML(target.emoji || '✨')}</span><span class="game-word">${escapeHTML(target.word || target.upper)}</span></div>`
    : mode === 'match'
      ? '<p class="game-instruction">NAJDI SLIKO</p>'
      : `<div class="game-word-card"><span class="game-picture" aria-hidden="true">${escapeHTML(target.emoji || '✨')}</span><span class="game-word">${escapeHTML(target.word || target.upper)}</span><button class="game-button game-listen" type="button" aria-label="Poslušaj besedo ${escapeHTML(target.word || target.upper)}">🔊</button></div>`;
  container.innerHTML = `${header}${prompt}<p class="game-choice-hint" aria-hidden="true">👇</p><div class="game-options is-onboarding${isPicture ? ' is-pictures' : ''}" role="group" aria-label="Možni odgovori">${items.map((item) => isPicture
    ? `<button class="game-option game-picture-option" type="button" data-answer="${escapeHTML(item.upper)}" aria-label="Slika: ${escapeHTML(item.word)}"><span class="game-option-emoji" aria-hidden="true">${escapeHTML(item.emoji || '✨')}</span><span>${escapeHTML(item.word || item.upper)}</span></button>`
    : `<button class="game-option" type="button" data-answer="${escapeHTML(item.upper)}" aria-label="Črka ${escapeHTML(item.upper)}">${escapeHTML(item.upper)}</button>`).join('')}</div><p class="game-status" role="status" aria-live="polite"></p>`;
  const optionButtons = [...container.querySelectorAll('.game-option')];
  let wrongAttempts = 0;
  let helpSpoken = false;
  optionButtons.forEach((button) => button.addEventListener('click', () => {
    if (completed || button.disabled) return;
    container.querySelector('.game-options').classList.remove('is-onboarding');
    attempts += 1;
    tone('tap');
    if (button.dataset.answer === target.upper) {
      button.classList.add('is-correct');
      optionButtons.forEach((option) => { option.disabled = true; });
      status('✓ SUPER!', 'success', 'Pravilno. Odlično ti gre.');
      speak(target.word || target.upper);
      complete();
      return;
    }
    button.classList.add('is-wrong');
    wrongAttempts += 1;
    const count = (wrongCounts.get(button.dataset.answer) || 0) + 1;
    wrongCounts.set(button.dataset.answer, count);
    if (count >= 2) {
      button.disabled = true;
      status('👀 DRUGA', 'hint', 'Ta možnost se umakne. Poskusi še s preostalimi.');
    } else status('👀 ŠE', 'hint', 'Skoraj. Poskusi še enkrat.');
    if (wrongAttempts < 2) speak('Skoraj. Poskusi še enkrat.');
    if (wrongAttempts >= 2) {
      const answer = optionButtons.find((option) => option.dataset.answer === target.upper);
      answer?.classList.add('is-guided');
      if (answer && !answer.querySelector('.game-pointing-hand')) answer.insertAdjacentHTML('beforeend', '<span class="game-pointing-hand" aria-hidden="true">👇</span>');
      status('👇 POGLEJ', 'hint', 'Poglej, sovica ti pomaga.');
      if (!helpSpoken) {
        speak(`Poglej, sovica ti pomaga. ${isPicture ? `Pritisni sliko: ${target.word}.` : `Izberi črko ${target.upper}.`}`);
        helpSpoken = true;
      }
    }
    }, { signal }));
  const listen = container.querySelector('.game-listen');
  listen?.addEventListener('click', () => { tone('tap'); speak(target.word || target.upper); }, { signal });
  if (mode === 'sound') speak(target.word || target.upper);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controller.abort();
      container.replaceChildren();
    },
  };
}
