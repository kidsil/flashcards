"""Plays every mode of every deck in headless Chromium, and checks the scales against a written-out table.

test_decks.py [--shots DIR] [deck ...]    all decks run in parallel unless some are named
"""
import argparse, pathlib, subprocess, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECKS = {
    'canada': ['flashcard', 'quiz', 'match', 'type', 'map'],
    'europe': ['flashcard', 'quiz', 'match', 'type', 'map'],
    'piano-scales': ['flashcard', 'quiz', 'match', 'build'],
}
args = argparse.ArgumentParser()
args.add_argument('--shots', type=pathlib.Path)
args.add_argument('decks', nargs='*')
args = args.parse_args()
SHOTS = args.shots
if not args.decks:
    extra = ['--shots', str(SHOTS)] if SHOTS else []
    runs = [subprocess.Popen([sys.executable, __file__, *extra, d]) for d in DECKS]
    sys.exit(max([r.wait() for r in runs]))

# Typed by hand, independently of scales.js. Order = as played, from the starting note up.
SCALES = {
    'C major': '', 'G major': 'F♯', 'D major': 'F♯ C♯', 'A major': 'C♯ F♯ G♯', 'E major': 'F♯ G♯ C♯ D♯',
    'B major': 'C♯ D♯ F♯ G♯ A♯', 'F♯ major': 'F♯ G♯ A♯ C♯ D♯ E♯', 'C♯ major': 'C♯ D♯ E♯ F♯ G♯ A♯ B♯',
    'F major': 'B♭', 'B♭ major': 'B♭ E♭', 'E♭ major': 'E♭ A♭ B♭', 'A♭ major': 'A♭ B♭ D♭ E♭',
    'D♭ major': 'D♭ E♭ G♭ A♭ B♭', 'G♭ major': 'G♭ A♭ B♭ C♭ D♭ E♭', 'C♭ major': 'C♭ D♭ E♭ F♭ G♭ A♭ B♭',
    'A natural minor': '', 'E natural minor': 'F♯', 'B natural minor': 'C♯ F♯', 'F♯ natural minor': 'F♯ G♯ C♯',
    'D natural minor': 'B♭', 'G natural minor': 'B♭ E♭', 'C natural minor': 'E♭ A♭ B♭',
    'F natural minor': 'A♭ B♭ D♭ E♭', 'B♭ natural minor': 'B♭ D♭ E♭ G♭ A♭',
    'A harmonic minor': 'G♯', 'E harmonic minor': 'F♯ D♯', 'B harmonic minor': 'C♯ F♯ A♯',
    'F♯ harmonic minor': 'F♯ G♯ C♯ E♯', 'C♯ harmonic minor': 'C♯ D♯ F♯ G♯ B♯',
    'G♯ harmonic minor': 'G♯ A♯ C♯ D♯ F×', 'D harmonic minor': 'B♭ C♯', 'G harmonic minor': 'B♭ E♭ F♯',
    'C harmonic minor': 'E♭ A♭', 'F harmonic minor': 'A♭ B♭ D♭', 'B♭ harmonic minor': 'B♭ D♭ E♭ G♭',
    'E♭ harmonic minor': 'E♭ G♭ A♭ B♭ C♭',
    'A melodic minor (going up)': 'F♯ G♯', 'D melodic minor (going up)': 'C♯', 'E melodic minor (going up)': 'F♯ C♯ D♯',
    'C melodic minor (going up)': 'E♭', 'F melodic minor (going up)': 'A♭ B♭', 'G melodic minor (going up)': 'B♭ F♯',
}

FAST = "const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, Math.min(ms || 0, 5), ...a);"


def finish(p, step, limit=400):
    """Repeat `step` until the results screen shows; return the score text."""
    for _ in range(limit):
        if p.locator('#results-section.active').count():
            return p.locator('#result-score').inner_text()
        step()
        p.wait_for_timeout(8)
    raise AssertionError('round never finished')


def play(p, mode, right=True):
    p.click(f'.mode-btn[data-mode={mode}]')
    js = p.evaluate
    if mode == 'flashcard':
        first = [not right]
        def step():
            p.keyboard.press('Space')
            # Clicked in the page: Playwright's own click would wait out the fade-in on every card
            js("s => document.querySelector(s).click()", '.rating-btn.learning' if first[0] else '.rating-btn.knew')
            first[0] = False
    elif mode == 'quiz':
        def step():
            js("""right => {
                const q = document.getElementById('quiz-question').textContent;
                const next = document.querySelector('#quiz-feedback .type-submit'); if (next) return next.click();
                const opts = [...document.querySelectorAll('#quiz-options .quiz-option:not(.disabled)')];
                if (!opts.length) return;
                if (opts.length !== 4 || new Set(opts.map(o => o.textContent)).size !== 4) throw Error('bad options: ' + q);
                const d = Flashcards.deck;
                const ok = o => d.cards.some(c => (d.ask(c) === q && c.back === o.textContent) ||
                    (d.askReverse && d.askReverse(c) === q && c.front === o.textContent));
                if (opts.filter(ok).length !== 1) throw Error('not exactly one right answer: ' + q);
                opts.find(o => ok(o) === right).click(); }""", right)
    elif mode == 'match':
        def step():
            js("""() => { const f = document.querySelector('#match-front .match-item:not(.matched)'); if (!f) return;
                const c = Flashcards.deck.cards.find(c => c.front === f.textContent); f.click();
                [...document.querySelectorAll('#match-back .match-item:not(.matched)')].find(b => b.textContent === c.back).click(); }""")
    elif mode == 'type':
        def step():
            js("""right => { const q = document.getElementById('type-question').textContent;
                document.getElementById('type-input').value = right ? Flashcards.deck.cards.find(c => Flashcards.deck.ask(c) === q).back : 'zzz';
                const b = document.getElementById('type-submit'); b.click(); b.click(); }""", right)
    elif mode == 'build':
        def step():
            js("""right => { const c = Flashcards.deck.cards.find(c => c.front === document.getElementById('build-question').textContent);
                if (right) c.notes.forEach((n, k) => { for (let t = 0; t < 4; t++) {
                    const b = document.querySelectorAll('.build-note')[k]; if (b.textContent !== n.name) b.click(); } });
                else document.querySelectorAll('.build-note')[1].click(), document.querySelectorAll('.build-note')[1].click(),
                     c.notes[1].shift === -1 && document.querySelectorAll('.build-note')[1].click();
                const b = document.getElementById('build-submit'); b.click(); b.click(); }""", right)
    elif mode == 'map':
        def step():
            js("""() => { const m = document.getElementById('map-question').textContent.match(/^Tap on: (.*)/);
                const c = Flashcards.deck.cards.find(c => c.front === m[1]);
                let el = document.querySelector('#map-svg-container svg').getElementById(c.id);
                if (el.tagName === 'g') el = el.querySelector('path');
                el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }""")
    return finish(p, step)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for name in args.decks:
        modes = DECKS[name]
        p = browser.new_context(viewport={'width': 800, 'height': 1100}).new_page()
        p.set_default_timeout(5000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        p.add_init_script(FAST)
        p.goto((ROOT / f'decks/{name}/index.html').as_uri())
        for mode in modes:
            assert '(100%)' in play(p, mode), (name, mode)
        for mode in modes:
            if mode in ('match', 'map'):
                continue
            score = play(p, mode, right=False)
            assert '(100%)' not in score, (name, mode, score)
        # A repeated flashcard round must count its misses again (the original apps didn't)
        assert '(100%)' not in play(p, 'flashcard', right=False)
        if 'map' in modes:
            # Every card has a shape, and a real mouse click on the map registers
            assert p.evaluate("""() => Flashcards.deck.cards.every(c => document.querySelector('#map-svg-container svg').getElementById(c.id))""")
            p.click('.mode-btn[data-mode=map]')
            p.click('label[for=mapmode-name]')
            finish(p, lambda: p.evaluate("""() => { const h = document.querySelector('.map-highlight'); if (!h) return;
                document.querySelector('#map-options .quiz-option:not(.disabled)')?.click(); }"""))
            p.click('.mode-btn[data-mode=map]')
            p.click('label[for=mapmode-find]')
            big = {'canada': 'CA-SK', 'europe': 'fr'}[name]
            shape = p.locator(f'#map-svg-container [id="{big}"]').first
            shape.scroll_into_view_if_needed()
            box = shape.bounding_box()
            p.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .55)
            assert p.locator('#map-progress-text').inner_text().startswith('1 /'), name
        if name == 'piano-scales':
            got = p.evaluate("Object.fromEntries(CARDS.map(c => [c.front, c.back]))")
            for scale, want in SCALES.items():
                assert got[scale] == (', '.join(want.split()) or 'No sharps or flats'), (scale, got[scale], want)
            assert len(got) == 60, len(got)
            # Narrow down to two exact scales, and see the choice survive a reload
            p.click('.filters summary')
            for f, vals in ((0, ['Natural minor', 'Harmonic minor']), (1, ['D'])):
                p.click(f'[data-f="{f}"][data-bulk=none]')
                for v in vals:
                    p.click(f'[data-f="{f}"][data-v="{v}"]')
            p.reload()
            assert p.locator('#filter-count').text_content() == '2 scales selected'
            assert '2 / 2' in play(p, 'quiz')
            assert '2 / 2' in play(p, 'match')
        # ?plain=1 hides streak, stars and best score, and survives the trip through the deck list
        p.goto((ROOT / 'index.html').as_uri() + '?plain=1')
        p.click(f'.decks a[href*="{name}"]')
        play(p, 'quiz')
        assert not p.locator('#result-stars').is_visible() and not p.locator('#stats-best').is_visible()
        p.click('.mode-btn[data-mode=quiz]')
        assert p.locator('#quiz-correct').is_visible() and not p.locator('#quiz-streak').is_visible()
        assert not errors, (name, errors)
        print('ok', name)

    if SHOTS:
        def shot(deck, mode, file, act='', w=800, h=1100):
            if deck not in args.decks:
                return
            q = browser.new_context(viewport={'width': w, 'height': h}).new_page()
            q.goto((ROOT / f'decks/{deck}/index.html').as_uri())
            q.click(f'.mode-btn[data-mode={mode}]')
            if act: q.evaluate(act)
            q.wait_for_timeout(500)
            q.screenshot(path=SHOTS / file)
        shot('canada', 'map', 'canada.png', h=1300)
        shot('europe', 'map', 'europe.png')
        shot('piano-scales', 'flashcard', 'piano.png', "document.querySelector('.filters').open = true; document.querySelector('[data-f=\"0\"][data-v=Major]').click(); document.querySelector('.reveal-btn').click()", h=1300)
        shot('piano-scales', 'build', 'build.png', "document.querySelectorAll('.build-note')[2].click(); document.querySelector('#build-submit').click()", 390, 844)
    browser.close()
