// Points for Daily, shared by all decks: 1 for each card finished, plus 5 for finishing the day's cards.
// The same whether the card was known, slow or needed a hint, so there is nothing to gain by guessing or by
// tapping "Knew It!" too early. Points never go down and a missed day costs nothing.
// Saved in this browser's localStorage. ?plain=1 turns points off (nothing shown,
// nothing saved); ?plain=points hides the other extras but keeps points.
const Points = (() => {
  const KEY = 'flashcards-points', BONUS = 5, LEVEL = 100;
  const on = [null, 'points'].includes(new URLSearchParams(location.search).get('plain'));
  const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || { total: 0, days: {} }; } catch { return { total: 0, days: {} }; }
  };

  function add(n, finishedDeck) {
    if (!on) return 0;
    const data = load(), now = today(), day = data.days[now] ||= { points: 0, finished: [] };
    if (finishedDeck) {
      if (day.finished.includes(finishedDeck)) return 0; // once a day per deck
      day.finished.push(finishedDeck);
    }
    data.total += n;
    day.points += n;
    Object.keys(data.days).forEach(d => { if (d < now - 60) delete data.days[d]; });
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
    return n;
  }

  function html() {
    if (!on) return '';
    const { total, days } = load(), now = today(), monday = now - (new Date().getDay() + 6) % 7;
    const level = Math.floor(total / LEVEL) + 1, into = total % LEVEL;
    const week = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, i) => {
      const d = monday + i;
      return `<span class="day${days[d] ? ' practised' : ''}${d === now ? ' today' : ''}">${name}</span>`;
    }).join('');
    return `<div class="points">
      <div class="points-line"><strong>Level ${level}</strong><span>${total} ${total === 1 ? 'point' : 'points'}</span></div>
      <div class="level-bar" title="${LEVEL - into} points to level ${level + 1}"><div style="width:${into / LEVEL * 100}%"></div></div>
      <div class="week">${week}</div></div>`;
  }

  return { on, add, html, card: () => add(1), finish: deck => add(BONUS, deck) };
})();
