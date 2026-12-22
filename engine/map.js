// Map mode. The deck page holds the SVG in <template id="map-svg">, and each card's `id` is the
// id of its <path> or <g>. Deck options, all optional:
//   map: { zoom: bool, small: [ids needing a bigger tap target], parents: { subRegionId: cardId } }
Flashcards.modes.map = (() => {
  const { $, esc, later, shuffle, scoreHtml, setScore, showResults, renderOptions, brief } = Flashcards;
  let cfg, svg, order, i, correct, wrong, missed, locked, finding;
  let home, view; // viewBox, for zoom
  const MARKS = ['map-correct', 'map-wrong', 'map-highlight', 'map-done'];

  const score = () => setScore('map', { correct, wrong, done: i });
  const cardById = id => Flashcards.deck.cards.find(c => c.id === id);

  // All paths of a card: its own shape (or group of shapes) plus any sub-regions drawn separately.
  function pathsOf(id) {
    const ids = [id, ...Object.keys(cfg.parents).filter(k => cfg.parents[k] === id)];
    return ids.map(x => svg.getElementById(x)).filter(Boolean)
      .flatMap(el => el.tagName.toLowerCase() === 'g' ? [...el.querySelectorAll('path')] : [el]);
  }
  const mark = (id, cls, on = true) => pathsOf(id).forEach(p => p.classList.toggle(cls, on));

  function cardAt(el) {
    for (; el && el !== svg; el = el.parentElement) {
      const c = el.id && cardById(cfg.parents[el.id] || el.id);
      if (c) return c;
    }
  }

  function clearLabel() { $('map-label')?.remove(); }
  function showLabel(path, text) {
    clearLabel();
    const box = $('map-svg-container'), r = path.getBoundingClientRect(), b = box.getBoundingClientRect();
    const label = document.createElement('div');
    label.className = label.id = 'map-label';
    label.textContent = text;
    label.style.left = r.left + r.width / 2 - b.left + 'px';
    label.style.top = r.top - b.top + 'px';
    box.appendChild(label);
    setTimeout(() => label.remove(), 2000);
  }

  function show() {
    clearLabel();
    if (i >= order.length) return showResults(correct, order.length, missed);
    const { front, back } = Flashcards.deck, c = order[i];
    locked = false;
    $('map-feedback').innerHTML = '';
    $('map-options').innerHTML = '';
    if (finding) {
      $('map-question').textContent = 'Tap on: ' + c.front;
      return;
    }
    $('map-question').textContent = `What is the ${back.noun} of the highlighted ${front.noun}?`;
    mark(c.id, 'map-highlight');
    renderOptions($('map-options'), c, 'back', ok => {
      if (ok) correct++; else { wrong++; missed.push(c); }
      i++;
      score();
      mark(c.id, 'map-highlight', false);
      if (ok) mark(c.id, 'map-done');
      $('map-feedback').innerHTML = (ok
        ? `<span class="good">Correct! That was <strong>${esc(c.front)}</strong></span>`
        : `<span class="bad">Nope!</span> That was <strong>${esc(c.front)}</strong>, ${esc(back.noun)} <strong>${esc(c.back)}</strong>`) + brief(c);
      later(show, 1800);
    });
  }

  function tap(e) {
    const got = cardAt(e.target);
    if (!got || locked) return;
    showLabel(e.target, got.front);
    if (!finding) return; // naming mode: a tap only tells you what it is
    locked = true;
    const c = order[i], ok = got === c;
    const answer = `${esc(Flashcards.deck.back.label)}: <strong>${esc(c.back)}</strong>`;
    if (ok) {
      correct++;
      mark(c.id, 'map-correct');
      $('map-feedback').innerHTML = `<span class="good">Correct! ${answer}</span>` + brief(c);
      later(() => { mark(c.id, 'map-correct', false); mark(c.id, 'map-done'); }, 800);
    } else {
      wrong++;
      missed.push(c);
      mark(got.id, 'map-wrong');
      mark(c.id, 'map-highlight');
      $('map-feedback').innerHTML = `<span class="bad">That's ${esc(got.front)}!</span>
        <strong>${esc(c.front)}</strong> is highlighted. ${answer}` + brief(c);
      later(() => { mark(got.id, 'map-wrong', false); mark(c.id, 'map-highlight', false); }, 2200);
    }
    i++;
    score();
    later(show, ok ? 1000 : 2500);
  }

  // ===== ZOOM / PAN =====
  function setView(v) { view = v; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
  // Resize the view to width w, keeping map point p (default: the centre) where it is on screen.
  function zoomTo(w, p = { x: view.x + view.w / 2, y: view.y + view.h / 2 }) {
    w = Math.max(home.w * 0.17, Math.min(home.w * 1.2, w));
    const k = w / view.w;
    setView({ x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k, w, h: view.h * k });
  }
  const toMap = p => new DOMPoint(p.clientX, p.clientY).matrixTransform(svg.getScreenCTM().inverse());

  function setupZoom() {
    const box = $('map-svg-container'), pointers = new Map();
    let pinch = null, pan = null;
    const [zoomIn, zoomOut, reset] = document.querySelectorAll('.map-zoom-btn');
    zoomIn.onclick = () => zoomTo(view.w * 0.7);
    zoomOut.onclick = () => zoomTo(view.w * 1.4);
    reset.onclick = () => setView({ ...home });

    box.addEventListener('wheel', e => { e.preventDefault(); zoomTo(view.w * (e.deltaY < 0 ? 0.85 : 1.15), toMap(e)); }, { passive: false });
    const dist = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const point = e => ({ clientX: e.clientX, clientY: e.clientY });

    // The pointer is captured only once a gesture has really started: capturing on pointerdown
    // would retarget the click that follows, and taps on the map would stop working.
    box.addEventListener('pointerdown', e => {
      pointers.set(e.pointerId, point(e));
      const ps = [...pointers.values()];
      pan = ps.length === 1 ? { start: ps[0], last: null } : null;
      if (ps.length === 2) {
        pointers.forEach((_, id) => { try { box.setPointerCapture(id); } catch {} });
        const mid = { clientX: (ps[0].clientX + ps[1].clientX) / 2, clientY: (ps[0].clientY + ps[1].clientY) / 2 };
        pinch = { d: dist(ps), w: view.w, at: toMap(mid) };
      }
    });
    box.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, point(e));
      if (pointers.size === 2 && pinch) return zoomTo(pinch.w * pinch.d / dist([...pointers.values()]), pinch.at);
      if (!pan || view.w >= home.w * 0.95) return; // pan only when zoomed in
      if (!pan.last) {
        if (dist([pan.start, e]) < 5) return; // still a tap
        try { box.setPointerCapture(e.pointerId); } catch {}
        pan.last = pan.start;
      }
      const a = toMap(pan.last), b = toMap(e);
      setView({ ...view, x: view.x - (b.x - a.x), y: view.y - (b.y - a.y) });
      pan.last = point(e);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => box.addEventListener(t, e => {
      pointers.delete(e.pointerId);
      pinch = pan = null;
    }));
  }

  return {
    label: 'Map',
    html: d => `<div class="map-container">
      <div class="map-mode-toggle">
        <input type="radio" name="mapmode" id="mapmode-find" checked>
        <label for="mapmode-find">Find the ${esc(d.front.short)}</label>
        <input type="radio" name="mapmode" id="mapmode-name">
        <label for="mapmode-name">Name the ${esc(d.back.short)}</label>
      </div>
      ${scoreHtml('map')}
      <div class="map-question" id="map-question"></div>
      ${d.map?.zoom ? `<div class="map-zoom-controls">
        <button type="button" class="map-zoom-btn" aria-label="Zoom in">+</button>
        <button type="button" class="map-zoom-btn" aria-label="Zoom out">&minus;</button>
        <button type="button" class="map-zoom-btn" aria-label="Reset zoom">&#x21bb;</button></div>` : ''}
      <div class="map-svg-container${d.map?.zoom ? ' zoomable' : ''}" id="map-svg-container"></div>
      <div class="quiz-options map-options" id="map-options"></div>
      <div class="map-feedback" id="map-feedback"></div>
    </div>`,
    setup() {
      cfg = { zoom: false, small: [], parents: {}, ...Flashcards.deck.map };
      $('map-svg-container').append($('map-svg').content.cloneNode(true));
      svg = $('map-svg-container').querySelector('svg');
      const { x, y, width: w, height: h } = svg.viewBox.baseVal;
      home = { x, y, w, h };
      setView({ ...home });
      Flashcards.deck.cards.forEach(c => pathsOf(c.id).forEach(p => {
        p.classList.add('is-region');
        if (cfg.small.includes(c.id)) p.style.cssText += ';stroke:#fff;stroke-width:4;paint-order:stroke';
      }));
      svg.addEventListener('click', tap);
      if (cfg.zoom) setupZoom();
      document.querySelectorAll('input[name="mapmode"]').forEach(r => r.addEventListener('change', () =>
        document.querySelector('.mode-btn[data-mode="map"]').click()));
    },
    start() {
      finding = $('mapmode-find').checked;
      order = shuffle(Flashcards.pool);
      i = correct = wrong = 0;
      missed = [];
      svg.querySelectorAll('.is-region').forEach(p => p.classList.remove(...MARKS));
      setView({ ...home });
      score();
      show();
    },
  };
})();
