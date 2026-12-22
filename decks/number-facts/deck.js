const EXTRA_TABLES = ['2', '5', '10', '11', '12'];

Flashcards.start({
  storageKey: 'number-facts-flashcards-stats',
  title: '<span>Number</span> Facts',
  subtitle: 'A few minutes a day, until you just know them',
  modes: ['review', 'type', 'quiz', 'match'],
  front: { label: 'Fact', short: 'Fact', noun: 'fact', plural: 'facts' },
  back: { label: 'Answer', short: 'Answer', noun: 'answer' },
  cards: CARDS,
  reverse: false,
  answer: 'type',
  fastMs: 3000,
  sessionSize: 30,
  newPerDay: 15,
  roundSize: 20,
  inputmode: 'numeric',
  waitOnWrong: true,
  prompt: c => c.flip && Math.random() < 0.5 ? c.flip : c.front,
  ask: c => `${c.front} = ?`,
  extra: c => `<div class="tip">${c.how}</div>`,
  filters: [
    { field: 'group', label: 'Type', options: ['Multiply', 'Divide', 'Add', 'Subtract'] },
    { field: 'tables', label: 'Times tables', options: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], default: ['3', '4', '6', '7', '8', '9'] },
  ],
  // A fact belongs to both its tables. The easy and extra tables stay out unless chosen themselves,
  // so picking 7 gives 7 × 8 but not 7 × 10.
  select: (c, chosen) => chosen.group.has(c.group) && (!c.tables ||
    c.tables.some(t => chosen.tables.has(t)) && c.tables.every(t => chosen.tables.has(t) || !EXTRA_TABLES.includes(t))),
});
