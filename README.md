# Flashcards

One study engine, many decks.

### ▶ [Play it live](https://kidsil.github.io/flashcards/)

Or open `index.html` in a browser: no build, server or install.

| Deck | Cards | Modes |
|---|---|---|
| [`decks/piano-scales`](https://kidsil.github.io/flashcards/decks/piano-scales/) | Sharps and flats in major, natural, harmonic and melodic minor scales | Flashcards, Quiz, Match, Build It |
| [`decks/canada`](https://kidsil.github.io/flashcards/decks/canada/) | 13 provinces and territories with capitals | Flashcards, Quiz, Match, Type It, Map |
| [`decks/europe`](https://kidsil.github.io/flashcards/decks/europe/) | 44 countries with capitals and landmarks | Flashcards, Quiz, Match, Type It, Map |

Canada and Europe were ported from `kidsil/canada-geography-flashcards` and `kidsil/europe-geography-flashcards`.

## Adding a deck

Copy `decks/canada`, drop the map if there isn't one, add a link in the root `index.html`, and edit the
`Flashcards.start({...})` call:

| Field | Meaning |
|---|---|
| `storageKey` | localStorage key for this deck's progress. Must be unique; changing it loses progress |
| `title`, `subtitle` | Heading (`title` is HTML) |
| `cards` | `[{ front, back, group, aliases? }]` plus any fields of your own. `front` must be unique |
| `front`, `back` | What each side is called: `{ label, short, noun }`, and `plural` for `front` |
| `modes` | Any of `flashcard`, `quiz`, `match`, `type`, `map`, or your own |
| `ask(card)`, `askReverse(card)` | Question wording |
| `reverse: false` | Never ask back to front (for decks where that has several right answers) |
| `extra(card)`, `brief(card)` | HTML shown with the answer: full version, one-line version |
| `distractors(card)` | Cards to prefer as wrong quiz answers |
| `waitOnWrong: true` | After a wrong quiz answer, wait for "Next" and show `extra` |
| `filters` | `[{ field, label, options, default }]`: lets the player choose cards by `card[field]` |
| `map` | See the top of `engine/map.js` |

A deck can add its own mode by setting `Flashcards.modes.<name>` before `start`;
`decks/piano-scales/build-mode.js` is an example.

## Plain mode

Add `?plain=1` to any page to hide the streak, stars and best score. Links between the pages keep it.

## Tests

`python3 tests/test_decks.py` plays every mode of every deck in headless Chromium (needs Python Playwright).
Decks run in parallel; name one to run only that, e.g. `python3 tests/test_decks.py canada`.

## Credits

The Europe map is adapted from [Blank map of Europe (with disputed regions)](https://commons.wikimedia.org/wiki/File:Blank_map_of_Europe_(with_disputed_regions).svg)
on Wikimedia Commons, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
