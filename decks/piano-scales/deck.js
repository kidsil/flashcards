Flashcards.start({
  storageKey: 'piano-scales-flashcards-stats',
  title: '<span>Piano</span> Scales',
  subtitle: 'Which sharps and flats does each scale have?',
  modes: ['flashcard', 'quiz', 'match', 'build', 'review'],
  front: { label: 'Scale', short: 'Scale', noun: 'scale', plural: 'scales' },
  back: { label: 'Sharps & flats', short: 'Sharps & flats', noun: 'sharps and flats' },
  cards: CARDS,
  reverse: false, // B♭ alone is both F major and D natural minor, so notes -> scale has no single answer
  ask: c => `Which sharps or flats are in ${c.front}?`,
  // The useful wrong answers are the same starting note in the other scale types
  distractors: c => CARDS.filter(x => x.tonic === c.tonic && x !== c),
  waitOnWrong: true,
  extra: scaleDetails,
  filters: [
    { field: 'group', label: 'Type', options: Object.keys(TYPES), default: ['Major', 'Natural minor', 'Harmonic minor'] },
    { field: 'tonic', label: 'Starting note', options: TONICS, default: ['C', 'D', 'E', 'F', 'G', 'A', 'B'] },
  ],
});
