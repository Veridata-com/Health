/**
 * Kannisto old-age mortality model: logit m(x) = ln(a) + b x.
 * Fitted by least squares on logit m(x) over a range of single ages, then
 * used for ages from `fromAge` to `toAge`, replacing an open age interval.
 * Thatcher, Kannisto and Vaupel (1998), The Force of Mortality at Ages 80 to 120.
 */
export function fitKannisto(mx, fitFrom, fitTo) {
  const xs = [];
  const ys = [];
  for (let x = fitFrom; x <= fitTo; x++) {
    const m = mx[x];
    if (!(m > 0 && m < 1)) continue;
    xs.push(x);
    ys.push(Math.log(m / (1 - m)));
  }
  const n = xs.length;
  if (n < 5) throw new Error('Kannisto fit needs at least five usable ages');
  const mxBar = xs.reduce((s, v) => s + v, 0) / n;
  const myBar = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mxBar) * (ys[i] - myBar);
    sxx += (xs[i] - mxBar) ** 2;
  }
  const b = sxy / sxx;
  const lnA = myBar - b * mxBar;
  return (x) => {
    const z = Math.exp(lnA + b * x);
    return z / (1 + z);
  };
}

/** m(x) for ages 0 to toAge: the table up to fromAge - 1, the Kannisto fit after. */
export function extendKannisto(mx, fromAge, toAge, fitFrom = 80) {
  const model = fitKannisto(mx, fitFrom, fromAge - 1);
  const out = mx.slice(0, fromAge);
  for (let x = fromAge; x <= toAge; x++) out.push(Number(model(x).toPrecision(6)));
  return out;
}
