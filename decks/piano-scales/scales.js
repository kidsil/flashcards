// Every scale is computed from its pattern of semitones, so there is no hand-typed table to get wrong.
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SIGN = { '-1': '\u266D', 0: '', 1: '\u266F', 2: '\u00D7' }; // flat, natural, sharp, double sharp

const TYPES = {
  'Major':          { name: 'major',          steps: [0, 2, 4, 5, 7, 9, 11] },
  'Natural minor':  { name: 'natural minor',  steps: [0, 2, 3, 5, 7, 8, 10] },
  'Harmonic minor': { name: 'harmonic minor', steps: [0, 2, 3, 5, 7, 8, 11] },
  'Melodic minor':  { name: 'melodic minor (going up)', steps: [0, 2, 3, 5, 7, 9, 11] },
};

const TONICS = ['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F', 'F♯', 'G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B', 'C♭'];
// Starting notes that have a real key signature (7 sharps/flats at most)
const NOT_MAJOR = ['D♯', 'G♯', 'A♯'];
const NOT_MINOR = ['D♭', 'G♭', 'C♭'];

const pitchOf = note => LETTER_PITCH[note[0]] + ({ '♭': -1, '♯': 1 }[note[1]] || 0);

function scaleNotes(tonic, steps) {
  const first = LETTERS.indexOf(tonic[0]), root = pitchOf(tonic);
  return steps.map((step, i) => {
    const letter = LETTERS[(first + i) % 7];
    const shift = ((root + step - LETTER_PITCH[letter]) % 12 + 18) % 12 - 6;
    return { letter, shift, name: letter + SIGN[shift], pitch: root + step };
  });
}

function makeCard(tonic, group) {
  const { name, steps } = TYPES[group];
  const notes = scaleNotes(tonic, steps);
  const altered = notes.filter(n => n.shift !== 0).map(n => n.name);
  const natural = scaleNotes(tonic, TYPES['Natural minor'].steps);
  const raised = i => `${natural[i].name} \u2192 ${notes[i].name}`;
  const tip = {
    'Major': '',
    'Natural minor': 'Exactly the key signature, nothing extra.',
    'Harmonic minor': `Natural minor with the 7th note raised: ${raised(6)}`,
    'Melodic minor': `Natural minor with the 6th and 7th raised going up: ${raised(5)}, ${raised(6)}. Going down, it's natural minor again.`,
  }[group];
  const flatsAndSharps = ns => ns.filter(n => n.shift !== 0).map(n => n.name).join(', ') || 'no sharps or flats';
  const count = altered.length ? `There ${altered.length === 1 ? 'is 1' : `are ${altered.length}`} to find` : 'Look for the black keys. Are there any?';
  const hints = {
    'Major': ['From each note to the next: whole, whole, half, whole, whole, whole, half step', count],
    'Natural minor': [`It has the same notes as ${notes[2].name} major`, count],
    'Harmonic minor': [`Start from ${tonic} natural minor: ${flatsAndSharps(natural)}`, `Now raise the 7th note, ${natural[6].name}`],
    'Melodic minor': [`Start from ${tonic} natural minor: ${flatsAndSharps(natural)}`, `Now raise the 6th and 7th notes, ${natural[5].name} and ${natural[6].name}`],
  }[group];
  return { hints, front: `${tonic} ${name}`, back: altered.join(', ') || 'No sharps or flats', group, tonic, notes, tip };
}

const CARDS = Object.keys(TYPES).flatMap(group =>
  TONICS.filter(t => !(group === 'Major' ? NOT_MAJOR : NOT_MINOR).includes(t)).map(t => makeCard(t, group)));

// Two octaves of piano with the scale lit up, sharps and flats in orange.
function keyboardSvg(card) {
  const W = 22, H = 90, whites = [], blacks = [];
  const top = { ...card.notes[0], pitch: card.notes[0].pitch + 12 };
  const start = (card.notes[0].pitch + 12) % 12;
  const at = new Map([...card.notes, top].map(n => [start + n.pitch - card.notes[0].pitch, n]));
  let x = 0;
  for (let p = 0; p < 24; p++) {
    const n = at.get(p), black = [1, 3, 6, 8, 10].includes(p % 12);
    const cls = `key ${black ? 'black' : 'white'}${n ? n.shift ? ' altered' : ' on' : ''}`;
    const [kx, kw, kh] = black ? [x - 7, 14, 54] : [x, W, H];
    (black ? blacks : whites).push(`<rect class="${cls}" x="${kx}" y="0" width="${kw}" height="${kh}" rx="2"/>` +
      (n ? `<text x="${kx + kw / 2}" y="${kh - 7}">${n.name}</text>` : ''));
    if (!black) x += W;
  }
  return `<svg class="keyboard" viewBox="-1 -1 ${14 * W + 2} ${H + 2}" role="img"
    aria-label="Piano keys: ${card.notes.map(n => n.name).join(' ')}">${whites.join('')}${blacks.join('')}</svg>`;
}

const scaleDetails = c => `<div class="scale-details">
  <div class="scale-notes">${[...c.notes, c.notes[0]].map(n => n.shift ? `<b>${n.name}</b>` : n.name).join(' ')}</div>
  ${keyboardSvg(c)}
  ${c.tip ? `<div class="scale-tip">${c.tip}</div>` : ''}</div>`;
