const HINTS = {
  improper: 'Same amount! Now write it as one fraction, like 7/2',
  mixed: 'Same amount! Now write it as a mixed number in simplest form, like 3 1/2',
  simplest: 'Same amount! Can you make the numbers smaller?',
  decimal: 'Same amount! Now write it as a decimal, like 0.3',
  percent: 'Same amount! Now write it as a percent, like 30%',
};

// "2 3/4", "11/4", "0.75" or "75%" -> its value, or NaN
function valueOf(s) {
  let m;
  if ((m = s.match(/^(?:(\d+) )?(\d+)\/(\d+)$/))) return +(m[1] || 0) + m[2] / m[3];
  if ((m = s.match(/^(\d*\.?\d+)(%?)$/))) return m[2] ? m[1] / 100 : +m[1];
  return NaN;
}

function check(typed, card) {
  let s = typed.trim().replace(/\s*\/\s*/g, '/').replace(/\s*(?:\+|and|-)\s*/g, ' ').replace(/\s+/g, ' ').replace(/\s*%/, '%').replace(',', '.');
  if (card.form === 'percent' && /^\d+$/.test(s)) s += '%';
  if (card.form === 'decimal' && /^\d*\.\d+$/.test(s)) s = String(+s); // .5 and 0.50 are fine
  if (s === card.back) return true;
  if (Math.abs(valueOf(s) - valueOf(card.back)) < 1e-9 && HINTS[card.form]) return HINTS[card.form];
  if (Number.isNaN(valueOf(s))) return 'Type a fraction like 3/4, or a mixed number like 2 3/4';
  return false;
}

Flashcards.start({
  storageKey: 'fractions-flashcards-stats',
  title: '<span>Fractions</span>',
  subtitle: 'New problems every time',
  modes: ['review', 'type', 'quiz', 'match'],
  front: { label: 'Problem', short: 'Problem', noun: 'problem', plural: 'skills' },
  back: { label: 'Answer', short: 'Answer', noun: 'answer' },
  cards: CARDS,
  reverse: false,
  answer: 'type',
  placeholder: 'like 3/4 or 2 3/4',
  sessionSize: 14,
  newPerDay: 14,
  roundSize: 14,
  waitOnWrong: true,
  check,
  prompt: c => c.ask,
  ask: c => c.ask,
  format: html => html.replace(/(\d+|\?)\/(\d+)/g, '<span class="frac"><span class="num">$1</span><span class="slash">/</span><span class="den">$2</span></span>'),
  extra: c => `${c.picture}<div class="tip">${Flashcards.fmt(c.how)}</div>`,
  filters: [
    { field: 'group', label: 'Skill', options: [...new Set(CARDS.map(c => c.group))], default: ['Mixed to improper', 'Improper to mixed'] },
  ],
});
