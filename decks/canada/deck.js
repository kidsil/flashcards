const ALIASES = { 'Quebec City': ['Quebec'], "St. John's": ['Saint Johns'] };

Flashcards.start({
  storageKey: 'canada-flashcards-stats', // same key as the original app, so progress carries over
  title: '<span>Canada</span> Provinces &amp; Capitals',
  subtitle: "10 provinces + 3 territories to learn - you've got this!",
  modes: ['flashcard', 'quiz', 'match', 'type', 'map', 'review'],
  front: { label: 'Province / Territory', short: 'Province', noun: 'province', plural: 'provinces' },
  back: { label: 'Capital', short: 'Capital', noun: 'capital' },
  cards: CARDS.map(c => ({ ...c, aliases: ALIASES[c.back], hints: [`Starts with ${c.back[0]}`, `Starts with ${c.back.slice(0, 3)}`] })),
  ask: c => `What is the capital of ${c.front}?`,
  askReverse: c => `Which province/territory has capital ${c.back}?`,
  map: { small: ['CA-PE', 'CA-NS', 'CA-NB'] },
});
