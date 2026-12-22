// One card per fact: 7 × 8 and 8 × 7 are the same card, shown either way round.
const CARDS = [];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// Wrong quiz answers: near misses, never negative
const near = (...ns) => ns.filter(n => n > 0).map(String);

range(2, 12).forEach(a => range(a, 12).forEach(b => {
  const p = a * b, tables = [String(a), String(b)];
  // Break the bigger number into 5 and the rest (or 10 and the rest)
  const cut = b > 10 ? 10 : 5;
  const how = b > 5 ? `${a} × ${b} = ${a} × ${cut} + ${a} × ${b - cut} = ${a * cut} + ${a * (b - cut)} = ${p}` : `${a} × ${b} = ${p}`;
  const hints = b > 5
    ? [`${a} × ${b} is ${a} × ${cut} and ${a} × ${b - cut} together`, `${a * cut} + ${a * (b - cut)} = ?`]
    : [`Count by ${b}s, ${a} times`, `${range(1, a - 1).map(k => k * b).join(', ')}, ...`];
  CARDS.push({ hints, front: `${a} × ${b}`, back: String(p), group: 'Multiply', flip: `${b} × ${a}`, tables, how,
    wrong: near(p + a, p - a, p + b, p - b, p + 1, p - 1, p + 10) });
  new Set([a, b]).forEach(d => {
    const q = p / d;
    const jump = q > 10 ? 10 : 5;
    const hints = [`Turn it around: ${d} × ? = ${p}`, q > 5
      ? `You know ${d} × ${jump} = ${d * jump}. How many more ${d}s to get to ${p}?`
      : `Count by ${d}s until you reach ${p}`];
    CARDS.push({ hints, front: `${p} ÷ ${d}`, back: String(q), group: 'Divide', tables, how: `${d} × ${q} = ${p}, so ${p} ÷ ${d} = ${q}`,
      wrong: near(q + 1, q - 1, q + 2, q - 2) });
  });
}));

// Only sums that cross ten
range(2, 9).forEach(a => range(a, 9).filter(b => a + b > 10).forEach(b => {
  const s = a + b, up = 10 - b;
  CARDS.push({ hints: [`How many more does ${b} need to make 10?`, `${b} + ${up} = 10. You still have ${a - up} left to add`],
    front: `${b} + ${a}`, back: String(s), group: 'Add', flip: `${a} + ${b}`, how: `${b} + ${up} = 10, and ${a - up} more is ${s}`,
    wrong: near(s + 1, s - 1, s + 2, s - 2) });
  new Set([a, b]).forEach(d => {
    const r = s - d;
    CARDS.push({ hints: [`Turn it around: ${d} + ? = ${s}`, `From ${d} up to 10 is ${10 - d}. How much more to ${s}?`],
      front: `${s} − ${d}`, back: String(r), group: 'Subtract', how: `From ${d} up to 10 is ${10 - d}, then ${s - 10} more: ${10 - d} + ${s - 10} = ${r}`,
      wrong: near(r + 1, r - 1, r + 2, r - 2) });
  });
}));
