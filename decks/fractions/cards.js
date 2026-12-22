// Each card is a skill, e.g. "Mixed to improper: quarters". make() gives it a new problem every time,
// so there are no answers to memorise, only the method.
const PARTS = { 2: 'halves', 3: 'thirds', 4: 'quarters', 5: 'fifths', 6: 'sixths', 8: 'eighths', 9: 'ninths', 10: 'tenths', 12: 'twelfths', 15: 'fifteenths' };
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[rand(0, arr.length - 1)];
const gcd = (a, b) => b ? gcd(b, a % b) : a;
// Numerators that leave n/d in simplest form
const lowest = d => Array.from({ length: d - 1 }, (_, i) => i + 1).filter(n => gcd(n, d) === 1);

const bar = (n, d) => `<div class="bar">${Array.from({ length: d }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`;
const wholes = (w, n, d) => `<div class="bars">${bar(d, d).repeat(w)}${bar(n, d)}</div>`;
const compare = (n1, d1, n2, d2) => `<div class="bars stacked">${bar(n1, d1)}${bar(n2, d2)}</div>`;

const CARDS = [];
const add = (group, d, make) => CARDS.push({ front: `${group}: ${PARTS[d]}`, group, make });

for (const d of [2, 3, 4, 5, 6, 8, 10]) {
  add('Mixed to improper', d, () => {
    const w = rand(1, 4), n = pick(lowest(d)), top = w * d + n;
    return {
      prompt: `${w} ${n}/${d}`, ask: `Write ${w} ${n}/${d} as an improper fraction`, form: 'improper', back: `${top}/${d}`,
      hints: [wholes(w, n, d), `How many ${PARTS[d]} are in ${w} ${w === 1 ? 'whole' : 'wholes'}? Then add the ${n} extra`],
      wrong: [`${w + n}/${d}`, `${w * n}/${d}`, `${w * d}/${d}`, `${top + 1}/${d}`, `${top - 1}/${d}`, `${top + d}/${d}`],
      picture: wholes(w, n, d), how: `${w} ${w === 1 ? 'whole is' : 'wholes are'} ${w} × ${d} = ${w * d} ${PARTS[d]}. Add ${n} more: ${top}/${d}`,
    };
  });
  add('Improper to mixed', d, () => {
    const w = rand(1, 4), n = pick(lowest(d)), top = w * d + n;
    return {
      prompt: `${top}/${d}`, ask: `Write ${top}/${d} as a mixed number`, form: 'mixed', back: `${w} ${n}/${d}`,
      hints: [`${d} ${PARTS[d]} make 1 whole. How many wholes can you make from ${top}?`, wholes(w, n, d)],
      wrong: [`${w + 1} ${n}/${d}`, `${n} ${w}/${d}`, `${w + 2} ${n}/${d}`, `${w} ${n}/${top}`, `${w + 3} ${n}/${d}`],
      picture: wholes(w, n, d), how: `${w} × ${d} = ${w * d}, so ${top} ${PARTS[d]} make ${w} ${w === 1 ? 'whole' : 'wholes'} with ${n} left over: ${w} ${n}/${d}`,
    };
  });
}

for (const d of [2, 3, 4, 5, 6]) add('Equivalent', d, () => {
  const n = pick(lowest(d)), k = rand(2, 4), N = n * k, D = d * k;
  return {
    prompt: `${n}/${d} = ?/${D}`, ask: `${n}/${d} = ?/${D}`, form: 'number', back: String(N),
    hints: [`What do you multiply ${d} by to get ${D}?`, `${d} × ${k} = ${D}. Now do the same to the top`],
    wrong: [n, n + D - d, N + 1, N - 1, N + 2, N + k].filter(x => x > 0).map(String),
    picture: compare(n, d, N, D), how: `${d} × ${k} = ${D}, so do the same on top: ${n} × ${k} = ${N}`,
  };
});

for (const D of [6, 8, 9, 10, 12, 15]) add('Simplest form', D, () => {
  const N = pick(Array.from({ length: D - 1 }, (_, i) => i + 1).filter(n => gcd(n, D) > 1)), g = gcd(N, D), n = N / g, d = D / g;
  return {
    prompt: `${N}/${D} in simplest form`, ask: `Write ${N}/${D} in simplest form`, form: 'simplest', back: `${n}/${d}`,
    hints: [`Which number divides both ${N} and ${D}?`, `Divide the top and the bottom by ${g}`],
    wrong: [`${N}/${D}`, `${n}/${D}`, `${n}/${d + 1}`, `${n + 1}/${d + 1}`, `${n + 1}/${d + 2}`],
    picture: compare(N, D, n, d), how: `${N} and ${D} both divide by ${g}: ${n}/${d}`,
  };
});

for (const d of [2, 4, 5, 10]) {
  const problem = () => {
    const n = pick(lowest(d)), pct = n * 100 / d;
    return { n, pct, dec: String(pct / 100), picture: `<div class="bars stacked">${bar(n, d)}</div>`, how: `${n}/${d} = ${pct}/100 = ${pct / 100} = ${pct}%` };
  };
  const pcts = pct => [pct + 5, pct - 5, pct + 10, pct + 20, 100 - pct].filter(x => x > 0 && x < 100 && x !== pct);
  add('Fraction to decimal', d, () => {
    const { n, pct, dec, picture, how } = problem();
    return { prompt: `${n}/${d} as a decimal`, ask: `Write ${n}/${d} as a decimal`, form: 'decimal', back: dec, hints: [`Make it out of 100: ${n}/${d} = ?/100`, `${n}/${d} = ${pct}/100. How do you write ${pct} hundredths?`], picture, how,
      wrong: [`${n}.${d}`, ...pcts(pct).map(x => String(x / 100))] };
  });
  add('Fraction to percent', d, () => {
    const { n, pct, picture, how } = problem();
    return { prompt: `${n}/${d} as a percent`, ask: `Write ${n}/${d} as a percent`, form: 'percent', back: `${pct}%`, hints: [`Percent means out of 100: ${n}/${d} = ?/100`, `${d} × ${100 / d} = 100, so what is ${n} × ${100 / d}?`], picture, how,
      wrong: [`${n * d}%`, ...pcts(pct).map(x => x + '%')].filter(x => x !== `${pct}%`) };
  });
  add('Percent to fraction', d, () => {
    const { n, pct, picture, how } = problem();
    return { prompt: `${pct}% as a fraction`, ask: `Write ${pct}% as a fraction in simplest form`, form: 'simplest', back: `${n}/${d}`, hints: [`Percent means out of 100: ${pct}/100`, `Divide the top and the bottom by ${100 / d}`], picture, how,
      wrong: [`1/${pct}`, `${pct}/10`, `${n}/${d + 1}`, `${n + 1}/${d + 2}`, `${n}/${d + 3}`] };
  });
}
