// Daily mode: a short session of the cards that are due today, plus a few new ones.
// Each card sits in a box. Knowing it moves it up a box, so it comes back after more days;
// missing it sends it back to the start. A right answer that needed a hint is not a mistake, but it
// stays in its box and comes back tomorrow. Deck options, all optional:
//   answer: 'type'       type the answer (default: reveal it and rate yourself)
//   fastMs: 3000         with 'type': a right answer that took longer to begin comes back tomorrow
//   sessionSize, newPerDay
Flashcards.modes.review = (() => {
  const { $, esc, later, shuffle, extra, text, fmt, refresh, checkAnswer, inputAttrs, setupHints, recordMistakes, showResults } = Flashcards;
  const DAYS = [1, 1, 3, 7, 14, 30, 60]; // days until a card in box n returns
  let hint, helped, earned;
  let queue, total, missed, seen, shownAt, tookMs, state; // state: 'ask' | 'wait' (moving on) | 'next' (needs a tap)

  const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const key = () => Flashcards.deck.storageKey + '-review';
  const load = () => { try { return JSON.parse(localStorage.getItem(key())) || {}; } catch { return {}; } };

  function pickToday() {
    const { sessionSize = 20, newPerDay = 10 } = Flashcards.deck, saved = load(), now = today();
    const cards = Flashcards.selected;
    const due = shuffle(cards.filter(c => saved[c.front]?.due <= now)).sort((a, b) => saved[a.front].box - saved[b.front].box);
    const startedToday = Object.values(saved).filter(x => x.first === now).length;
    // Cards from earlier days that haven't stuck yet take the place of new ones
    const unsettled = cards.filter(c => saved[c.front]?.box === 0 && saved[c.front].first !== now).length;
    const fresh = shuffle(cards.filter(c => !saved[c.front])).slice(0, Math.max(0, newPerDay - startedToday - unsettled));
    return shuffle([...due, ...fresh].slice(0, sessionSize));
  }

  // Only the first try of the day counts; repeats within a session are just practice.
  function grade(c, ok, slow) {
    if (seen.has(c)) return;
    seen.add(c);
    const saved = load(), now = today(), old = saved[c.front];
    const box = !ok ? 0 : slow ? old?.box || 0 : old ? Math.min(old.box + 1, DAYS.length - 1) : 2;
    saved[c.front] = { box, due: now + (ok && !slow ? DAYS[box] : 1), first: old?.first ?? now };
    try { localStorage.setItem(key(), JSON.stringify(saved)); } catch {}
    if (!ok) { missed.push(c); recordMistakes([c]); }
  }

  function progress() {
    const done = total - queue.length;
    $('review-progress').style.width = done / total * 100 + '%';
    $('review-progress-text').textContent = done + ' / ' + total;
  }

  function show() {
    if (!queue.length) {
      earned += Points.finish(Flashcards.deck.storageKey);
      showResults(total - missed.length, total, missed);
      if (Points.on) $('result-points').innerHTML = `<p class="earned">+${earned} points</p>` + Points.html();
      return;
    }
    const c = refresh(queue[0]);
    state = 'ask';
    progress();
    $('review-prompt').innerHTML = fmt(Flashcards.deck.prompt ? Flashcards.deck.prompt(c) : text(c, 'front'));
    $('review-prompt').dataset.card = c.front;
    $('review-feedback').innerHTML = '';
    if (typed()) {
      const inp = $('review-input');
      inp.value = '';
      inp.className = 'type-input';
      inp.focus();
      $('review-submit').textContent = 'Check';
    } else {
      $('review-submit').textContent = 'Show Answer';
      $('review-submit').style.display = '';
    }
    hint = setupHints($('review-hint'), $('review-hints'), c, typed() && $('review-input'));
    shownAt = performance.now();
    tookMs = null;
  }
  const typed = () => Flashcards.deck.answer === 'type';

  // Known cards leave the session; the others come back a few cards later.
  function settle(c, ok, slow) {
    if (hint.used) helped.set(c, (helped.get(c) || 0) + 1);
    grade(c, ok, slow || hint.used);
    queue.shift();
    // After three goes with hints, leave it for tomorrow
    const again = !ok || slow || (hint.used && helped.get(c) < 3);
    if (!again) earned += Points.card();
    $('review-hint').style.display = 'none';
    $('review-hints').innerHTML = '';
    if (again) queue.splice(Math.min(4, queue.length), 0, c);
    progress();
  }

  function submit() {
    if (state === 'wait') return;
    if (state === 'next') return show();
    const c = queue[0], fb = $('review-feedback');
    if (!typed()) {
      state = 'wait';
      $('review-submit').style.display = $('review-hint').style.display = 'none';
      fb.innerHTML = `<div class="fc-answer-value">${fmt(c.back)}</div>${extra(c)}
        <div class="rating-btns"><button class="rating-btn learning">Still Learning</button>
        <button class="rating-btn knew">Knew It!</button></div>`;
      fb.querySelectorAll('.rating-btn').forEach((b, k) => { b.onclick = () => { settle(c, k === 1, false); show(); }; });
      return;
    }
    const inp = $('review-input');
    if (!inp.value.trim()) return;
    const ok = checkAnswer(c, inp.value);
    if (typeof ok === 'string') { fb.textContent = ok; return; }
    const { fastMs } = Flashcards.deck;
    const slow = ok && !hint.used && !!fastMs && tookMs > fastMs && !seen.has(c); // once per session is enough
    inp.classList.add(ok ? 'correct' : 'wrong');
    if (ok) {
      fb.innerHTML = '<span class="good">Correct!</span>';
      state = 'wait';
      later(show, 700);
    } else {
      fb.innerHTML = `<span class="bad">It's <strong>${fmt(c.back)}</strong></span>` + extra(c);
      state = 'next';
      $('review-submit').textContent = 'Next \u2192';
    }
    settle(c, ok, slow);
  }

  return {
    label: 'Daily',
    html: d => `<div class="type-container">
      <div id="review-points"></div>
      <div id="review-round">
        <div class="progress-container">
          <div class="progress-fill" id="review-progress"></div>
          <div class="progress-text" id="review-progress-text"></div>
        </div>
        <div class="review-prompt" id="review-prompt"></div>
        ${d.answer === 'type' ? `<input class="type-input" id="review-input" ${inputAttrs(d)}><br>` : ''}
        <button class="type-submit" id="review-submit"></button>
        <button class="hint-btn" id="review-hint"></button>
        <div id="review-hints"></div>
        <div class="quiz-feedback" id="review-feedback"></div>
      </div>
      <p class="empty" id="review-done"></p>
      <p class="review-note">Daily remembers which ${esc(d.front.plural)} you knew${d.fastMs ? ' right away' : ''},
        so it can bring back the others. It's saved only in this browser.</p>
    </div>`,
    setup() {
      $('review-submit').onclick = submit;
      $('review-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
      // Time to the first keystroke: how long remembering took, not typing speed
      $('review-input')?.addEventListener('input', () => { tookMs ??= performance.now() - shownAt; });
      // Time away from the page isn't thinking time
      document.addEventListener('visibilitychange', () => { shownAt = performance.now(); });
    },
    start() {
      queue = pickToday();
      total = queue.length;
      missed = [];
      seen = new Set();
      helped = new Map();
      earned = 0;
      $('review-points').innerHTML = Points.html();
      $('review-round').style.display = total ? '' : 'none';
      $('review-done').style.display = total ? 'none' : '';
      if (total) return show();
      const now = today(), next = Math.min(...Flashcards.selected.map(c => load()[c.front]?.due ?? now + 1));
      $('review-done').textContent = `All done for today! More ${next <= now + 1 ? 'tomorrow' : `in ${next - now} days`}.`;
    },
  };
})();
