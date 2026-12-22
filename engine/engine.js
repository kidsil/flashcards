// Flashcards engine. A deck calls Flashcards.start({...}); see README.md for the deck format.
// Plain scripts on purpose: decks open by double-clicking index.html, with no build or server.
const Flashcards = (() => {
  let deck, currentMode;
  let selected; // cards the filters let through
  let pool;     // cards in this round: all of `selected`, or `roundSize` of them
  let session = 0; // bumped on every mode start, so timers from an abandoned round do nothing

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const later = (fn, ms) => { const s = session; setTimeout(() => { if (s === session) fn(); }, ms); };
  const extra = c => deck.extra ? deck.extra(c) : '';  // rich HTML, shown when an answer is revealed
  const brief = c => deck.brief ? deck.brief(c) : '';  // one short line, shown in feedback and results
  // What a side says. Cards with make() show a freshly made problem (`prompt`); `front` stays their fixed name.
  const text = (c, side) => side === 'front' ? c.prompt || c.front : c.back;
  const fmt = t => deck.format ? deck.format(esc(t)) : esc(t);
  const refresh = c => c.make ? Object.assign(c, c.make()) : c;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const byGroup = () => deck.groups.flatMap(g => shuffle(pool.filter(c => c.group === g)));
  function weakFirst(cards = pool) {
    const weak = new Set(weakFronts());
    return [...shuffle(cards.filter(c => weak.has(c.front))), ...shuffle(cards.filter(c => !weak.has(c.front)))];
  }

  // Four choices including the right one. `side` is 'back' or 'front'. Cards that would also be a
  // correct answer (same text on the other side) are never offered as wrong ones.
  function options(card, side) {
    const other = side === 'back' ? 'front' : 'back';
    const seen = new Set([text(card, side)]);
    const wrongs = [];
    const addText = t => {
      if (wrongs.length < 3 && !seen.has(t)) { seen.add(t); wrongs.push(t); }
    };
    const add = c => { if (text(c, other) !== text(card, other)) addText(text(c, side)); };
    if (side === 'back') shuffle(card.wrong || []).forEach(addText);
    if (deck.distractors) shuffle(deck.distractors(card)).forEach(add);
    shuffle(pool).forEach(add);
    shuffle(deck.cards).forEach(add); // a small selection borrows from the rest of the deck
    return shuffle([text(card, side), ...wrongs]);
  }

  // Accents are folded, so "Reykjavík" matches "Reykjavik"
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  // true, false, or a hint (string) meaning "nearly, try again"
  const checkAnswer = (c, typed) => deck.check ? deck.check(typed, c)
    : [c.back, ...(c.aliases || [])].map(normalize).includes(normalize(typed));
  const inputAttrs = d => `placeholder="${esc(d.placeholder || `Type the ${d.back.noun}...`)}" autocomplete="off"
    ${d.inputmode ? `inputmode="${d.inputmode}"` : ''}`;

  // Hint button: one nudge per tap from card.hints (HTML strings). With `reveal`, a last tap shows
  // the answer, to be typed. Returns { used } so a mode can tell whether help was needed.
  function setupHints(button, box, card, reveal) {
    const hints = card.hints || [], state = { used: false };
    let n = 0;
    const paint = () => {
      const more = n < hints.length;
      button.style.display = hints.length && (more || (reveal && n === hints.length)) ? '' : 'none';
      button.textContent = more ? (n ? 'Another hint' : 'Hint') : 'Show me';
    };
    box.innerHTML = '';
    button.onclick = () => {
      state.used = true;
      const h = document.createElement('div');
      h.className = 'hint';
      if (n < hints.length) h.innerHTML = deck.format ? deck.format(hints[n]) : hints[n];
      else {
        box.innerHTML = '';
        h.innerHTML = `<strong>${fmt(card.back)}</strong>${extra(card)}<div>Now you type it.</div>`;
      }
      n++;
      box.appendChild(h);
      paint();
      if (reveal) reveal.focus();
    };
    paint();
    return state;
  }

  function renderOptions(el, card, side, onAnswer) {
    const correct = text(card, side);
    let locked = false;
    el.innerHTML = '';
    options(card, side).forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option';
      btn.innerHTML = fmt(opt);
      btn.dataset.value = opt;
      btn.onclick = () => {
        if (locked) return;
        locked = true;
        btn.classList.add(opt === correct ? 'correct' : 'wrong');
        el.querySelectorAll('.quiz-option').forEach(b => {
          b.classList.add('disabled');
          if (b.dataset.value === correct) b.classList.add('correct');
        });
        onAnswer(opt === correct);
      };
      el.appendChild(btn);
    });
  }

  // Score line + progress bar, shared by every scored mode.
  const scoreHtml = (p, right = 'correct', wrong = 'wrong', streak = false) => `
    <div class="progress-container">
      <div class="progress-fill" id="${p}-progress"></div>
      <div class="progress-text" id="${p}-progress-text"></div>
    </div>
    <div class="score-display">
      <span class="correct" id="${p}-correct">0</span> ${right} &nbsp;|&nbsp;
      <span class="wrong" id="${p}-wrong">0</span> ${wrong}
      ${streak ? `<span class="streak-part">&nbsp;|&nbsp; <span class="streak" id="${p}-streak">0 streak</span></span>` : ''}
    </div>`;
  function setScore(p, { correct, wrong, done, total = pool.length, streak }) {
    $(p + '-correct').textContent = correct;
    $(p + '-wrong').textContent = wrong;
    $(p + '-progress').style.width = (total ? done / total * 100 : 0) + '%';
    $(p + '-progress-text').textContent = done + ' / ' + total;
    if (streak !== undefined) $(p + '-streak').textContent = streak + ' streak';
  }

  // ===== MODES =====
  // { label, html(deck), setup(), start(), key(event) }; add more with Flashcards.modes.<name> = {...}
  const modes = {};

  modes.flashcard = (() => {
    let queue, done, missed, revealed;
    const reversed = () => !!$('dir-reverse')?.checked;

    function show() {
      if (!queue.length) return showResults(pool.length - missed.size, pool.length, [...missed]);
      revealed = false;
      const c = queue[0], [q, a] = reversed() ? ['back', 'front'] : ['front', 'back'];
      $('fc-prompt-label').textContent = deck[q].label;
      $('fc-prompt-value').innerHTML = fmt(text(c, q));
      $('fc-think-prompt').textContent = 'Think of the ' + deck[a].noun + '...';
      $('fc-answer-area').innerHTML = '<button class="reveal-btn">Show Answer</button>';
      $('fc-answer-area').firstChild.onclick = reveal;
      $('fc-progress').style.width = done / pool.length * 100 + '%';
      $('fc-progress-text').textContent = done + ' / ' + pool.length + ' mastered';
      const learning = queue.filter(x => missed.has(x)).length;
      $('fc-counter').innerHTML = queue.length + ' remaining' +
        (learning ? ` &middot; <span class="still-learning">${learning} still learning</span>` : '');
      $('fc-groups').innerHTML = deck.groups.filter(g => pool.some(x => x.group === g)).map(g => {
        const left = queue.filter(x => x.group === g).length;
        const cls = c.group === g ? ' active-region' : left ? '' : ' done-region';
        return `<span class="region-chip${cls}">${esc(g)}${left ? ` (${left})` : ' \u2713'}</span>`;
      }).join('');
    }

    function reveal() {
      if (revealed || !queue.length) return;
      revealed = true;
      const c = queue[0], a = reversed() ? 'front' : 'back';
      $('fc-answer-area').innerHTML = `
        <div class="fc-answer-box">
          <div class="fc-answer-label">${esc(deck[a].label)}</div>
          <div class="fc-answer-value">${fmt(text(c, a))}</div>
          ${extra(c)}
        </div>
        <div class="rating-btns">
          <button class="rating-btn learning">Still Learning</button>
          <button class="rating-btn knew">Knew It!</button>
        </div>`;
      const [no, yes] = $('fc-answer-area').querySelectorAll('.rating-btn');
      no.onclick = () => rate(false);
      yes.onclick = () => rate(true);
    }

    function rate(knew) {
      const c = queue.shift();
      if (knew) done++;
      else {
        recordMistakes([c]);
        missed.add(c);
        // Bring it back later in the round, but not straight away
        queue.splice(Math.min(queue.length, Math.max(3, Math.floor(queue.length * 0.6))), 0, c);
      }
      show();
    }

    return {
      label: 'Flashcards',
      html: d => `<div class="flashcard-container">
        ${d.reverse === false ? '' : `<div class="direction-toggle">
          <input type="radio" name="dir" id="dir-forward" checked>
          <label for="dir-forward">${esc(d.front.short)} &rarr; ${esc(d.back.short)}</label>
          <input type="radio" name="dir" id="dir-reverse">
          <label for="dir-reverse">${esc(d.back.short)} &rarr; ${esc(d.front.short)}</label>
        </div>`}
        <div class="region-chips" id="fc-groups"></div>
        <div class="progress-container">
          <div class="progress-fill" id="fc-progress"></div>
          <div class="progress-text" id="fc-progress-text"></div>
        </div>
        <div class="fc-prompt-card">
          <div class="fc-prompt-label" id="fc-prompt-label"></div>
          <div class="fc-prompt-value" id="fc-prompt-value"></div>
          <div class="fc-think-prompt" id="fc-think-prompt"></div>
        </div>
        <div class="fc-answer-area" id="fc-answer-area"></div>
        <div class="fc-counter" id="fc-counter"></div>
      </div>`,
      setup() {
        document.querySelectorAll('input[name="dir"]').forEach(r => r.addEventListener('change', () => queue.length && show()));
        // Swipe left reveals the answer
        const el = $('flashcard-section');
        let x, y, t;
        el.addEventListener('touchstart', e => { ({ clientX: x, clientY: y } = e.changedTouches[0]); t = Date.now(); }, { passive: true });
        el.addEventListener('touchend', e => {
          const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
          if (Date.now() - t < 400 && dx < -60 && -dx > Math.abs(dy) * 1.5) reveal();
        });
      },
      start() { queue = byGroup(); done = 0; missed = new Set(); show(); },
      key(e) { if (!revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reveal(); } },
    };
  })();

  modes.quiz = (() => {
    let order, i, correct, wrong, streak, missed;
    const score = () => setScore('quiz', { correct, wrong, streak, done: i });

    function show() {
      if (i >= order.length) return showResults(correct, order.length, missed);
      const c = order[i];
      const side = deck.reverse === false || Math.random() > 0.3 ? 'back' : 'front';
      $('quiz-question').innerHTML = `<div>${fmt(side === 'back' ? deck.ask(c) : deck.askReverse(c))}</div>`;
      $('quiz-feedback').innerHTML = '';
      renderOptions($('quiz-options'), c, side, ok => {
        if (ok) { correct++; streak++; } else { wrong++; streak = 0; missed.push(c); }
        i++;
        score();
        const stay = !ok && deck.waitOnWrong; // let the player study the right answer before moving on
        $('quiz-feedback').innerHTML = (ok ? '<span class="good">Correct!</span>'
          : `<span class="bad">Nope!</span> It's <strong>${fmt(text(c, side))}</strong>`) +
          (stay ? extra(c) + '<button class="type-submit">Next \u2192</button>' : brief(c));
        if (stay) $('quiz-feedback').querySelector('.type-submit').onclick = show;
        else later(show, 1200);
      });
    }

    return {
      label: 'Quiz',
      html: () => `<div class="quiz-container">${scoreHtml('quiz', 'correct', 'wrong', true)}
        <div class="quiz-question" id="quiz-question"></div>
        <div class="quiz-options" id="quiz-options"></div>
        <div class="quiz-feedback" id="quiz-feedback"></div>
      </div>`,
      start() { order = weakFirst(); i = correct = wrong = streak = 0; missed = []; score(); show(); },
    };
  })();

  modes.match = (() => {
    const BATCH = 5;
    let order, round, correct, wrong, missed, selected;
    const score = () => setScore('match', { correct, wrong, done: correct });

    function show() {
      const batch = order.slice(round * BATCH, (round + 1) * BATCH);
      if (!batch.length) return showResults(pool.length - missed.size, pool.length, [...missed]);
      selected = null;
      const groups = [...new Set(batch.map(c => c.group))];
      $('match-round-info').textContent = `Round ${round + 1} \u2014 ${groups.join(' + ')}`;
      let left = batch.length;
      ['front', 'back'].forEach(side => {
        const col = $('match-' + side);
        col.innerHTML = '';
        shuffle(batch).forEach(card => {
          const el = document.createElement('div');
          el.className = 'match-item';
          el.innerHTML = `<div>${fmt(text(card, side))}</div>`;
          const item = { el, card, side };
          el.onclick = () => click(item);
          col.appendChild(el);
        });
      });

      function click(item) {
        if (item.el.classList.contains('matched')) return;
        if (!selected || selected.side === item.side) {
          selected?.el.classList.remove('selected');
          selected = item;
          item.el.classList.add('selected');
          return;
        }
        const prev = selected;
        selected = null;
        // Compare text, not cards: two cards in a round may share an answer
        const [f, b] = prev.side === 'front' ? [prev, item] : [item, prev];
        if (f.card.back === b.card.back) {
          [prev, item].forEach(x => { x.el.classList.remove('selected'); x.el.classList.add('matched'); });
          correct++;
          score();
          if (--left === 0) { round++; later(show, 600); }
        } else {
          wrong++;
          missed.add(f.card).add(b.card);
          score();
          [prev, item].forEach(x => x.el.classList.add('wrong-match'));
          setTimeout(() => [prev, item].forEach(x => {
            x.el.classList.remove('wrong-match');
            if (x !== selected) x.el.classList.remove('selected');
          }), 500);
        }
      }
    }

    return {
      label: 'Match',
      html: d => `<div class="match-container">${scoreHtml('match', 'matched', 'mistakes')}
        <div class="match-round-info" id="match-round-info"></div>
        <div class="match-grid">
          <div class="match-column"><h3>${esc(d.front.label)}</h3><div id="match-front"></div></div>
          <div class="match-column"><h3>${esc(d.back.label)}</h3><div id="match-back"></div></div>
        </div>
      </div>`,
      start() { order = byGroup(); round = correct = wrong = 0; missed = new Set(); score(); show(); },
    };
  })();

  modes.type = (() => {
    let order, i, correct, wrong, missed, answered;
    const score = () => setScore('type', { correct, wrong, done: i });

    function show() {
      if (i >= order.length) return showResults(correct, order.length, missed);
      answered = false;
      $('type-question').innerHTML = fmt(deck.ask(order[i]));
      const inp = $('type-input');
      inp.value = '';
      inp.className = 'type-input';
      inp.focus();
      $('type-answer').innerHTML = '';
      $('type-submit').textContent = 'Check';
      setupHints($('type-hint'), $('type-hints'), order[i], inp);
    }

    function check() {
      if (answered) return show();
      const c = order[i], inp = $('type-input');
      if (!inp.value.trim()) return;
      const ok = checkAnswer(c, inp.value);
      if (typeof ok === 'string') { $('type-answer').textContent = ok; return; }
      answered = true;
      $('type-hint').style.display = 'none';
      $('type-hints').innerHTML = '';
      if (ok) correct++; else { wrong++; missed.push(c); }
      inp.classList.add(ok ? 'correct' : 'wrong');
      $('type-answer').innerHTML = (ok ? '<span class="good">Correct!</span>'
        : `<span class="bad">The answer is: <strong>${fmt(c.back)}</strong></span>`) +
        (!ok && deck.waitOnWrong ? extra(c) : brief(c));
      i++;
      score();
      $('type-submit').textContent = 'Next \u2192';
    }

    return {
      label: 'Type It',
      html: d => `<div class="type-container">${scoreHtml('type')}
        <div class="type-question" id="type-question"></div>
        <input class="type-input" id="type-input" ${inputAttrs(d)}><br>
        <button class="type-submit" id="type-submit">Check</button>
        <button class="hint-btn" id="type-hint"></button>
        <div id="type-hints"></div>
        <div class="type-answer" id="type-answer"></div>
      </div>`,
      setup() {
        $('type-submit').onclick = check;
        $('type-input').addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
      },
      start() { order = shuffle(pool); i = correct = wrong = 0; missed = []; score(); show(); },
    };
  })();

  // ===== NAVIGATION + RESULTS =====
  function showSection(name) {
    document.querySelectorAll('.section').forEach(s => s.classList.toggle('active', s.id === name + '-section'));
  }

  function switchMode(mode) {
    session++;
    currentMode = mode;
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    pool = deck.roundSize ? weakFirst(selected).slice(0, deck.roundSize) : selected;
    pool.forEach(refresh);
    if (!selected.length) return showSection('empty');
    showSection(mode);
    modes[mode].start();
  }

  function showResults(correct, total, missed) {
    session++;
    recordSession(currentMode, correct, total, missed);
    showSection('results');
    $('result-points').innerHTML = '';
    const pct = Math.round(correct / total * 100);
    const [stars, title, cls] = pct === 100 ? [3, 'PERFECT! Amazing!', 'perfect']
      : pct >= 70 ? [2, 'Great job!', 'great'] : [1, 'Keep practicing!', 'keep-going'];
    $('result-stars').textContent = '\u2B50'.repeat(stars);
    $('result-title').textContent = title;
    $('result-score').className = 'big-score ' + cls;
    $('result-score').textContent = `${correct} / ${total} (${pct}%)`;
    $('result-missed').style.display = missed.length ? 'block' : 'none';
    $('result-missed-list').innerHTML = missed.map(c =>
      `<li><strong>${fmt(text(c, 'front'))}</strong> \u2192 ${fmt(c.back)}${brief(c)}</li>`).join('');
  }

  // ===== STATS (localStorage, one key per deck) =====
  function loadStats() {
    try { return JSON.parse(localStorage.getItem(deck.storageKey)) || { mistakes: {}, sessions: [] }; }
    catch { return { mistakes: {}, sessions: [] }; }
  }
  function saveStats(stats) {
    try { localStorage.setItem(deck.storageKey, JSON.stringify(stats)); } catch {}
  }
  function recordMistakes(cards, stats = loadStats()) {
    cards.forEach(c => { stats.mistakes[c.front] = (stats.mistakes[c.front] || 0) + 1; });
    saveStats(stats);
  }
  function recordSession(mode, correct, total, missed) {
    const stats = loadStats(), now = new Date();
    const time = now.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' +
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    stats.sessions = [...stats.sessions, { mode, correct, total, time, missed: missed.map(c => c.front) }].slice(-20);
    // Flashcards record each miss as it happens
    recordMistakes(mode === 'flashcard' ? [] : missed, stats);
    renderStats();
  }
  const weakFronts = () => Object.entries(loadStats().mistakes).filter(e => e[1] >= 2).map(e => e[0]);

  function renderStats() {
    const { sessions, mistakes } = loadStats();
    const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
    const pct = s => Math.round(s.correct / s.total * 100);
    $('stats-sessions').textContent = plural(sessions.length, 'session');
    $('stats-best').textContent = sessions.length ? 'Best: ' + Math.max(...sessions.map(pct)) + '%' : '-';
    const weak = weakFronts().length;
    $('stats-weak-count').textContent = weak ? plural(weak, 'weak spot') : 'No weak spots';
    $('stats-weak-list').innerHTML = Object.entries(mistakes).sort((a, b) => b[1] - a[1]).map(([front, n]) => {
      const c = deck.cards.find(x => x.front === front);
      return `<div class="weak-item"><span class="pair">${esc(front)}${c?.make ? '' : ` \u2192 ${esc(c ? c.back : '?')}`}</span>
        <span class="miss-count">${plural(n, 'miss', 'misses')}</span></div>`;
    }).join('') || '<em>No data yet - start practicing!</em>';
    $('stats-session-list').innerHTML = sessions.slice(-10).reverse().map(s =>
      `<div class="session-entry">${esc(s.time)} \u2014 ${esc(modes[s.mode]?.label || s.mode)}:
        <strong>${s.correct}/${s.total}</strong> (${pct(s)}%)
        ${s.missed.length ? `<span class="session-missed">missed: ${esc(s.missed.join(', '))}</span>` : ''}</div>`
    ).join('') || '<em>No sessions yet</em>';
  }

  // ===== CARD FILTERS (optional) =====
  // deck.filters: [{ field, label, options: [strings], default: [strings] }], matched against card[field],
  // or by deck.select(card, chosen) where chosen is { field: Set }
  let chosen = {};
  const filterKey = () => deck.storageKey + '-filters';

  function applyFilters() {
    const filters = deck.filters || [];
    selected = deck.cards.filter(c => deck.select ? deck.select(c, chosen)
      : filters.every(f => chosen[f.field].has(c[f.field])));
    if (!filters.length) return;
    $('filter-count').textContent = `${selected.length} ${selected.length === 1 ? deck.front.noun : deck.front.plural} selected`;
    $('filter-rows').innerHTML = filters.map((f, i) => `
      <div class="filter-row"><h4>${esc(f.label)}</h4><div class="filter-chips">
        ${f.options.map(o => `<button class="filter-chip" data-f="${i}" data-v="${esc(o)}"
          aria-pressed="${chosen[f.field].has(o)}">${esc(o)}</button>`).join('')}
        <button class="filter-chip bulk" data-f="${i}" data-bulk="all">All</button>
        <button class="filter-chip bulk" data-f="${i}" data-bulk="none">None</button>
      </div></div>`).join('');
  }

  function setupFilters() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(filterKey())) || {}; } catch {}
    deck.filters.forEach(f => {
      const valid = (saved[f.field] || []).filter(v => f.options.includes(v));
      chosen[f.field] = new Set(valid.length ? valid : f.default || f.options);
    });
    $('filter-rows').addEventListener('click', e => {
      const b = e.target.closest('.filter-chip');
      if (!b) return;
      const f = deck.filters[b.dataset.f], set = chosen[f.field], v = b.dataset.v;
      if (b.dataset.bulk) chosen[f.field] = new Set(b.dataset.bulk === 'all' ? f.options : []);
      else if (!set.delete(v)) set.add(v);
      const save = Object.fromEntries(deck.filters.map(x => [x.field, [...chosen[x.field]]]));
      try { localStorage.setItem(filterKey(), JSON.stringify(save)); } catch {}
      applyFilters();
      switchMode(currentMode);
    });
  }

  // ===== START =====
  function start(d) {
    deck = d;
    deck.groups = deck.groups || [...new Set(deck.cards.map(c => c.group))];
    const page = document.createElement('div');
    // ?plain=1 hides the game-like extras: streak, stars, best score and points. ?plain=points keeps points.
    const plain = new URLSearchParams(location.search).get('plain');
    document.documentElement.classList.toggle('plain', plain !== null);
    page.innerHTML = `
      <a class="all-decks" href="../../index.html${plain === null ? '' : `?plain=${encodeURIComponent(plain)}`}">&larr; All decks</a>
      <h1>${deck.title}</h1>
      <p class="subtitle">${esc(deck.subtitle)}</p>
      <div class="mode-bar">${deck.modes.map(m =>
        `<button class="mode-btn" data-mode="${m}">${esc(modes[m].label)}</button>`).join('')}</div>
      ${deck.filters ? `<details class="filters">
        <summary>Choose ${esc(deck.front.plural)} <span id="filter-count"></span></summary>
        <div id="filter-rows"></div></details>` : ''}
      <div class="stats-bar" id="stats-bar" role="button" tabindex="0">
        <div class="stats-summary">
          <span class="sessions" id="stats-sessions"></span><span class="best" id="stats-best"></span>
          <span class="weak-count" id="stats-weak-count"></span><span class="stats-toggle" id="stats-toggle">&#9660;</span>
        </div>
        <div class="stats-detail" id="stats-detail">
          <h4>Weak Spots (most missed)</h4><div id="stats-weak-list"></div>
          <div class="stats-session-log"><h4>Recent Sessions</h4><div id="stats-session-list"></div></div>
          <button class="stats-reset" id="stats-reset">Reset All Stats</button>
        </div>
      </div>
      ${deck.modes.map(m => `<div id="${m}-section" class="section">${modes[m].html(deck)}</div>`).join('')}
      <div id="empty-section" class="section"><p class="empty">Nothing selected. Open
        &ldquo;Choose ${esc(deck.front.plural)}&rdquo; above and pick some.</p></div>
      <div id="results-section" class="section"><div class="results">
        <div class="stars" id="result-stars"></div><h2 id="result-title"></h2>
        <div class="big-score" id="result-score"></div>
        <div id="result-points"></div>
        <div class="missed-list" id="result-missed"><h3>Review these:</h3><ul id="result-missed-list"></ul></div>
        <button class="restart-btn" id="restart">Try Again</button>
      </div></div>`;
    document.body.prepend(page);

    document.querySelectorAll('.mode-btn').forEach(b => { b.onclick = () => switchMode(b.dataset.mode); });
    $('restart').onclick = () => switchMode(currentMode);
    const toggleStats = () => {
      $('stats-toggle').innerHTML = $('stats-detail').classList.toggle('open') ? '&#9650;' : '&#9660;';
    };
    $('stats-bar').onclick = toggleStats;
    $('stats-bar').onkeydown = e => {
      if (e.target === $('stats-bar') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleStats(); }
    };
    $('stats-reset').onclick = e => {
      e.stopPropagation();
      if (confirm('Reset all stats? This clears your mistake history, session log and Daily progress for this deck.')) {
        localStorage.removeItem(deck.storageKey);
        localStorage.removeItem(deck.storageKey + '-review');
        renderStats();
      }
    };
    document.addEventListener('keydown', e => {
      if (e.target.closest?.('.stats-bar, .filters, a')) return;
      if ($(currentMode + '-section').classList.contains('active')) modes[currentMode].key?.(e);
    });

    if (deck.filters) setupFilters();
    applyFilters();
    deck.modes.forEach(m => modes[m].setup?.());
    renderStats();
    switchMode(deck.modes[0]);
  }

  return {
    start, modes,
    // For custom modes:
    $, esc, later, shuffle, weakFirst, renderOptions, scoreHtml, setScore, showResults, extra, brief,
    text, fmt, refresh, setupHints, checkAnswer, inputAttrs, recordMistakes,
    get deck() { return deck; }, get pool() { return pool; }, get selected() { return selected; },
  };
})();
