"""Plays every mode of every deck in headless Chromium, and checks the scales against a written-out table.

test_decks.py [--shots DIR] [deck ...]    all decks run in parallel unless some are named
"""
import argparse, pathlib, re, subprocess, sys
from fractions import Fraction
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECKS = {
    'canada': ['flashcard', 'quiz', 'match', 'type', 'map', 'review'],
    'europe': ['flashcard', 'quiz', 'match', 'type', 'map', 'review'],
    'piano-scales': ['flashcard', 'quiz', 'match', 'build', 'review'],
    'number-facts': ['review', 'type', 'quiz', 'match'],
    'fractions': ['review', 'type', 'quiz', 'match'],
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

FAST = """const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, Math.min(ms || 0, 5), ...a);
const fake = sessionStorage.getItem('test-date'), RealDate = Date;
if (fake) window.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fake])); } };"""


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
                const opts = [...document.querySelectorAll('#quiz-options .quiz-option:not(.disabled)')], val = o => o.dataset.value;
                if (!opts.length) return;
                if (opts.length !== 4 || new Set(opts.map(val)).size !== 4) throw Error('bad options: ' + q);
                const d = Flashcards.deck;
                const ok = o => Flashcards.pool.some(c => (d.ask(c) === q && c.back === val(o)) ||
                    (d.askReverse && d.askReverse(c) === q && c.front === val(o)));
                if (opts.filter(ok).length !== 1) throw Error('not exactly one right answer: ' + q);
                opts.find(o => ok(o) === right).click(); }""", right)
    elif mode == 'match':
        def step():
            js("""() => { const f = document.querySelector('#match-front .match-item:not(.matched)'); if (!f) return;
                const c = Flashcards.pool.find(c => Flashcards.text(c, 'front') === f.textContent); f.click();
                [...document.querySelectorAll('#match-back .match-item:not(.matched)')].find(b => b.textContent === c.back).click(); }""")
    elif mode == 'type':
        def step():
            js("""right => { const q = document.getElementById('type-question').textContent;
                document.getElementById('type-input').value = right ? Flashcards.pool.find(c => Flashcards.deck.ask(c) === q).back : '99999';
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
    elif mode == 'review':
        first = [not right]
        def step():
            review_step(p, not first[0])
            first[0] = False
        if p.locator('#review-done').is_visible():
            return 'done for today'
    return finish(p, step)


def review_step(p, right=True, slow=False):
    p.evaluate("""([right, slow]) => {
        const b = document.getElementById('review-submit'), inp = document.getElementById('review-input');
        if (b.textContent.startsWith('Next')) return b.click();
        if (inp) {
            if (inp.classList.contains('correct')) return; // already moving on
            const c = Flashcards.deck.cards.find(c => c.front === document.getElementById('review-prompt').dataset.card);
            inp.value = right ? c.back : '99999';
            const now = performance.now;
            if (slow) { const t = now.call(performance) + 9000; performance.now = () => t; }
            inp.dispatchEvent(new Event('input'));
            performance.now = now;
            return b.click();
        }
        b.click();
        document.querySelector(right ? '#review-feedback .knew' : '#review-feedback .learning').click(); }""", [right, slow])


def value(s):
    s = s.strip()
    if s.endswith('%'): return Fraction(s[:-1]) / 100
    return sum(Fraction(x) for x in s.split())


def check_math(p, name):
    if name == 'number-facts':
        cards = p.evaluate('CARDS')
        for c in cards:
            for q in filter(None, (c['front'], c.get('flip'))):
                assert Fraction(eval(q.replace('×', '*').replace('÷', '/').replace('−', '-'))) == int(c['back']), c
            assert c['back'] not in c['wrong'], c
            chains = re.findall(r'[\d ×+÷−]+(?:=[\d ×+÷−]+)+', c['how'])
            assert chains, c
            for chain in chains:  # every part of "a = b = c" has the same value
                parts = chain.replace('×', '*').replace('÷', '/').replace('−', '-').split('=')
                assert len({eval(x.strip()) for x in parts}) == 1, c
        assert len({c['front'] for c in cards}) == len(cards)
        # 6 tables: 21 products + 36 divisions; crossing ten: 20 sums + 36 differences
        assert p.evaluate('Flashcards.selected.length') == 113
    else:
        for _ in range(100):
            for c in p.evaluate('CARDS.map(c => ({...c, ...c.make()}))'):
                form, back = c['form'], c['back']
                assert back not in c['wrong'] or form in ('improper', 'mixed', 'simplest', 'number'), c
                assert len(set(c['wrong']) - {back}) >= 3, c
                if form == 'number':
                    left, right = c['prompt'].split(' = ')
                    assert Fraction(left) == Fraction(right.replace('?', back)), c
                    continue
                asked = value(re.search(r'(\d+ \d+/\d+|\d+/\d+|\d+%)', c['ask'])[0])
                assert asked == value(back), c
                frac = back.split()[-1]
                if '/' in frac:
                    assert str(Fraction(frac)) == frac, ('not lowest terms', c)
                    assert (Fraction(frac) > 1) == (form == 'improper'), c
                    assert (' ' in back) == (form == 'mixed'), c
        check = lambda typed, back, form: p.evaluate('([t, back, form]) => check(t, { back, form })', [typed, back, form])
        assert check(' 11 / 4', '11/4', 'improper') is True and check('2 and 3/4', '2 3/4', 'mixed') is True
        assert check('1/14', '11/4', 'improper') is False and check('.50', '0.5', 'decimal') is True
        assert check('75', '75%', 'percent') is True and check('70', '75%', 'percent') is False
        for typed, back, form in (('2 3/4', '11/4', 'improper'), ('4/8', '1/2', 'simplest'), ('hello', '1/2', 'simplest')):
            assert isinstance(check(typed, back, form), str), typed


def check_hints_and_points(p, name):
    """A hint is not a mistake, but the card returns this session and tomorrow; points don't depend on it."""
    p.evaluate("localStorage.clear()")
    p.reload()
    p.click('.mode-btn[data-mode=review]')
    assert all(len(h) == 2 for h in p.evaluate("Flashcards.selected.map(c => c.hints)"))
    card = p.locator('#review-prompt').get_attribute('data-card')
    typed = p.locator('#review-input').count()
    for label in ['Hint', 'Another hint'] + ['Show me'] * typed:
        assert p.locator('#review-hint').inner_text() == label
        p.click('#review-hint')
        hint = p.locator('#review-hints').inner_text()
        assert 'undefined' not in hint and 'NaN' not in hint, hint
    assert not p.locator('#review-hint').is_visible()
    review_step(p)
    again = []
    def step():
        if p.locator('#review-prompt').get_attribute('data-card') == card: again.append(1)
        review_step(p)
    assert '(100%)' in finish(p, step)
    assert again, 'hinted card did not come back in the session'
    stats = lambda k: p.evaluate("k => JSON.parse(localStorage.getItem(Flashcards.deck.storageKey + k) || '{}')", k)
    saved = stats('-review')
    assert saved[card]['due'] == saved[card]['first'] + 1 and card not in stats('')['mistakes']
    points = p.evaluate("JSON.parse(localStorage.getItem('flashcards-points')).total")
    assert points == len(saved) + 5, (points, len(saved))
    assert f'+{points} points' in p.locator('#result-points').inner_text()
    p.goto((ROOT / 'index.html').as_uri())
    assert f'{points} points' in p.locator('#points').inner_text() and p.locator('.day.practised').count() == 1
    # Plain mode neither shows nor saves points
    p.evaluate("localStorage.clear()")
    p.goto((ROOT / f'decks/{name}/index.html').as_uri() + '?plain=1')
    play(p, 'review')
    assert p.locator('.points').count() == 0 and p.evaluate("localStorage.getItem('flashcards-points')") is None
    # ?plain=points keeps points but not the streak, stars or best score, also via the deck list
    p.goto((ROOT / f'decks/{name}/index.html').as_uri() + '?plain=points')
    p.click('.all-decks')
    assert p.locator('.points').count() == 1
    p.click(f'.decks a[href*="{name}"]')
    p.evaluate("localStorage.clear()")
    play(p, 'review')
    assert p.locator('#result-points .points').is_visible() and p.evaluate("localStorage.getItem('flashcards-points')")
    assert not p.locator('#result-stars').is_visible() and not p.locator('#stats-best').is_visible()
    p.evaluate("localStorage.clear()")
    p.goto((ROOT / f'decks/{name}/index.html').as_uri())


def check_calendar(p, name):
    """Daily brings cards back on the right day."""
    p.evaluate("localStorage.clear()")
    p.evaluate("sessionStorage.setItem('test-date', '2026-12-22T17:00:00')")
    p.reload()
    p.click('.mode-btn[data-mode=review]')
    prompt = lambda: p.locator('#review-prompt').get_attribute('data-card')
    missed, slow = prompt(), None
    review_step(p, right=False)
    if name == 'number-facts':
        p.wait_for_timeout(20); review_step(p); p.wait_for_timeout(20)
        slow = prompt()
        assert slow != missed
        review_step(p, slow=True)
    finish(p, lambda: review_step(p))
    saved = p.evaluate("JSON.parse(localStorage.getItem(Flashcards.deck.storageKey + '-review'))")
    today = saved[missed]['first']
    for front, x in saved.items():
        assert x['due'] - today == (1 if front in (missed, slow) else 3), (front, x)
    assert len(saved) == p.evaluate('Math.min(Flashcards.deck.newPerDay || 10, Flashcards.selected.length)')
    p.click('#restart')
    assert 'All done for today' in p.locator('#review-done').inner_text()
    p.evaluate("sessionStorage.setItem('test-date', '2026-12-23T07:00:00')")
    p.reload()
    p.click('.mode-btn[data-mode=review]')
    fronts = set()
    def step():
        fronts.add(prompt()); review_step(p)
    finish(p, step)
    assert missed in fronts and (not slow or slow in fronts), 'missed card did not return'
    known = set(saved) - {missed, slow}
    assert not known & fronts, 'a known card came back too early'
    p.evaluate("localStorage.clear()")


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
            if mode in ('match', 'map', 'review'):
                continue
            score = play(p, mode, right=False)
            assert '(100%)' not in score, (name, mode, score)
        # A repeated flashcard round must count its misses again (the original apps didn't)
        if 'flashcard' in modes:
            assert '(100%)' not in play(p, 'flashcard', right=False)
        if name in ('number-facts', 'fractions'):
            check_math(p, name)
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
        check_calendar(p, name)
        check_hints_and_points(p, name)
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
        shot('number-facts', 'review', 'facts.png', "document.querySelector('#review-input').value = '1'; document.querySelector('#review-submit').click()", 390, 844)
        shot('fractions', 'review', 'fractions.png', "document.querySelector('#review-input').value = '1'; document.querySelector('#review-submit').click()")
        shot('number-facts', 'review', 'hint.png', "localStorage.setItem('flashcards-points', JSON.stringify({ total: 143, days: {} })); Points.card(); while (!document.querySelector('#review-prompt').textContent.includes('÷')) document.querySelector('.mode-btn[data-mode=review]').click(); document.querySelector('#review-hint').click(); document.querySelector('#review-hint').click()", 390, 844)
        shot('fractions', 'quiz', 'fractions-quiz.png')
        shot('piano-scales', 'flashcard', 'piano.png', "document.querySelector('.filters').open = true; document.querySelector('[data-f=\"0\"][data-v=Major]').click(); document.querySelector('.reveal-btn').click()", h=1300)
        shot('piano-scales', 'build', 'build.png', "document.querySelectorAll('.build-note')[2].click(); document.querySelector('#build-submit').click()", 390, 844)
    browser.close()
