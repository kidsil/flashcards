# Flashcards

One study engine, many decks.

### ▶ [Play it live](https://kidsil.github.io/flashcards/)

Or open `index.html` in a browser: no build, server or install.

| Deck | Cards | Modes |
|---|---|---|
| [`decks/number-facts`](https://kidsil.github.io/flashcards/decks/number-facts/) | Times tables to 12, division, adding and subtracting across ten | Daily, Type It, Quiz, Match |
| [`decks/fractions`](https://kidsil.github.io/flashcards/decks/fractions/) | Mixed ↔ improper, equivalent, simplest form, decimals, percents; new problems every time | Daily, Type It, Quiz, Match |
| [`decks/piano-scales`](https://kidsil.github.io/flashcards/decks/piano-scales/) | Sharps and flats in major, natural, harmonic and melodic minor scales | Flashcards, Quiz, Match, Build It, Daily |
| [`decks/canada`](https://kidsil.github.io/flashcards/decks/canada/) | 13 provinces and territories with capitals | Flashcards, Quiz, Match, Type It, Map, Daily |
| [`decks/europe`](https://kidsil.github.io/flashcards/decks/europe/) | 44 countries with capitals and landmarks | Flashcards, Quiz, Match, Type It, Map, Daily |

Canada and Europe were ported from `kidsil/canada-geography-flashcards` and `kidsil/europe-geography-flashcards`.

## Daily mode

`engine/review.js` picks the cards due today plus a few new ones. A known card returns after 3, 7, 14, 30, then
60 days; a missed one returns tomorrow. In number facts, a right answer that took over 3 seconds to start also
returns tomorrow. A right answer that needed a hint is not a mistake, but the
card returns a few cards later and again tomorrow. Cards that haven't stuck yet hold back new ones. Dates and boxes are kept only in the browser's localStorage, and only Daily changes them.

## Points

`engine/points.js`: Daily gives 1 point per card finished and 5 for finishing the day's cards, the same with or
without hints, so guessing gains nothing. 100 points make a level. The week row shows days practised; there is no
streak to lose. One total covers all decks, saved in the browser. `?plain=1` switches points off.

## Adding a deck

Copy `decks/canada`, drop the map if there isn't one, add a link in the root `index.html`, and edit the
`Flashcards.start({...})` call:

| Field | Meaning |
|---|---|
| `storageKey` | localStorage key for this deck's progress. Must be unique; changing it loses progress |
| `title`, `subtitle` | Heading (`title` is HTML) |
| `cards` | `[{ front, back, group, aliases? }]` plus any fields of your own. `front` must be unique |
| `front`, `back` | What each side is called: `{ label, short, noun }`, and `plural` for `front` |
| `modes` | Any of `flashcard`, `quiz`, `match`, `type`, `map`, `review` (Daily), or your own |
| `answer`, `fastMs`, `sessionSize`, `newPerDay` | Daily options, see the top of `engine/review.js` |
| `roundSize` | Cards per round in the other modes, for big decks |
| `card.make()` | Makes a fresh problem each round: returns `prompt`, `back` and anything else (see `decks/fractions`) |
| `card.hints` | Nudges for the Hint button in Daily and Type It, one per tap (HTML) |
| `card.wrong` | Wrong quiz answers to prefer |
| `check(typed, card)` | Custom answer check: true, false, or a hint to try again |
| `format(html)` | Styles card text, e.g. stacked fractions |
| `inputmode`, `placeholder` | For the typing box |
| `ask(card)`, `askReverse(card)` | Question wording |
| `reverse: false` | Never ask back to front (for decks where that has several right answers) |
| `extra(card)`, `brief(card)` | HTML shown with the answer: full version, one-line version |
| `distractors(card)` | Cards to prefer as wrong quiz answers |
| `waitOnWrong: true` | After a wrong quiz answer, wait for "Next" and show `extra` |
| `filters` | `[{ field, label, options, default }]`: lets the player choose cards by `card[field]`, or by your own `select(card, chosen)` |
| `map` | See the top of `engine/map.js` |

A deck can add its own mode by setting `Flashcards.modes.<name>` before `start`;
`decks/piano-scales/build-mode.js` is an example.

## Plain mode

Add `?plain=1` to any page to hide the streak, stars, best score and points, or `?plain=points` to hide all but the points. Links between the pages keep it.

## Tests

`python3 tests/test_decks.py` plays every mode of every deck in headless Chromium (needs Python Playwright).
Decks run in parallel; name one to run only that, e.g. `python3 tests/test_decks.py canada`.

## Credits

The Europe map is adapted from [Blank map of Europe (with disputed regions)](https://commons.wikimedia.org/wiki/File:Blank_map_of_Europe_(with_disputed_regions).svg)
on Wikimedia Commons, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
