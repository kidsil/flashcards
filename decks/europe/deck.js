const ALIASES = {
  'Kyiv': ['Kiev'], 'Chisinau': ['Kishinev'], 'Vatican City': ['Vatican'],
  'Andorra la Vella': ['Andorra'], 'San Marino': ['San Marino City'], 'Bern': ['Berne'],
};

Flashcards.start({
  storageKey: 'europe-flashcards-stats', // same key as the original app, so progress carries over
  title: '<span>Europe</span> Countries &amp; Capitals',
  subtitle: "44 countries across 5 regions - let's learn them all!",
  modes: ['flashcard', 'quiz', 'match', 'type', 'map', 'review'],
  front: { label: 'Country', short: 'Country', noun: 'country', plural: 'countries' },
  back: { label: 'Capital', short: 'Capital', noun: 'capital' },
  cards: CARDS.map(c => ({ ...c, aliases: ALIASES[c.back], hints: [`Starts with ${c.back[0]}`, `${c.icon} ${c.landmark}`] })),
  ask: c => `What is the capital of ${c.front}?`,
  askReverse: c => `Which country has capital ${c.back}?`,
  extra: c => `<div class="fc-extra"><span class="fc-extra-icon">${c.icon}</span> ${c.landmark}</div>`,
  brief: c => `<div class="brief">${c.icon} ${c.landmark}</div>`,
  map: {
    zoom: true,
    small: ['ad', 'li', 'lu', 'mc', 'mt', 'me', 'mk', 'sm', 'va'],
    // Disputed areas the source map draws separately count as the internationally recognised country
    parents: { cy_northern: 'cy', ua_donetsk: 'ua', ua_luhansk: 'ua', md_transnistria: 'md' },
  },
});
