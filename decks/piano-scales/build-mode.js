// "Build It": spell the whole scale by tapping each note to natural, sharp or flat.
Flashcards.modes.build = (() => {
  const { $, scoreHtml, setScore, showResults, weakFirst, extra } = Flashcards;
  let order, i, correct, wrong, missed, picks, checked;
  const score = () => setScore('build', { correct, wrong, done: i });

  function paint() {
    const c = order[i];
    $('build-notes').innerHTML = c.notes.map((n, k) =>
      `<button class="build-note${picks[k] ? ' altered' : ''}" data-k="${k}" ${k === 0 ? 'disabled' : ''}>${n.letter}${SIGN[picks[k]]}</button>`).join('');
  }

  function show() {
    if (i >= order.length) return showResults(correct, order.length, missed);
    const c = order[i];
    checked = false;
    picks = c.notes.map((n, k) => k === 0 ? n.shift : 0); // the scale's name gives away its first note
    $('build-question').textContent = c.front;
    $('build-feedback').innerHTML = '';
    $('build-submit').textContent = 'Check';
    paint();
  }

  function submit() {
    if (checked) return show();
    const c = order[i], ok = c.notes.every((n, k) => n.shift === picks[k]);
    checked = true;
    if (ok) correct++; else { wrong++; missed.push(c); }
    $('build-notes').querySelectorAll('.build-note').forEach((b, k) => {
      b.disabled = true;
      b.classList.add(c.notes[k].shift === picks[k] ? 'right' : 'wrong');
    });
    $('build-feedback').innerHTML = (ok ? '<span class="good">Correct!</span>'
      : `<span class="bad">Not quite.</span> It's <strong>${c.back}</strong>`) + extra(c);
    $('build-submit').textContent = 'Next \u2192';
    i++;
    score();
  }

  return {
    label: 'Build It',
    html: () => `<div class="build-container">${scoreHtml('build')}
      <div class="type-question" id="build-question"></div>
      <p class="build-help">Tap a note to make it sharp or flat</p>
      <div class="build-notes" id="build-notes"></div>
      <button class="type-submit" id="build-submit">Check</button>
      <div class="quiz-feedback" id="build-feedback"></div>
    </div>`,
    setup() {
      $('build-submit').onclick = submit;
      $('build-notes').onclick = e => {
        const b = e.target.closest('.build-note');
        if (!b || checked) return;
        // Double sharps are offered only in the few scales that have one
        const cycle = order[i].notes.some(n => n.shift === 2) ? [0, 1, -1, 2] : [0, 1, -1];
        const k = +b.dataset.k;
        picks[k] = cycle[(cycle.indexOf(picks[k]) + 1) % cycle.length];
        paint();
        $('build-notes').children[k].focus();
      };
    },
    start() { order = weakFirst(); i = correct = wrong = 0; missed = []; score(); show(); },
  };
})();
