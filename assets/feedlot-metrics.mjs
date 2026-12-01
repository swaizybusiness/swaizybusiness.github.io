// Synthetic teaching data. Entries are hundredths of kg per head per day.
export const weeks = Object.freeze([
  [120, 840], [124, 855], [118, 824], [128, 856], [132, 858], [136, 870],
].map(row => Object.freeze(row)));

// Round the exact rational once, to display precision. Signed zero is never printed.
export function hundredths(numerator, denominator) {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError('Expected a safe integer numerator and a positive safe integer denominator.');
  }
  const n = BigInt(numerator);
  const d = BigInt(denominator);
  const magnitude = (((n < 0n ? -n : n) * 200n) + d) / (2n * d);
  const result = Number(n < 0n ? -magnitude : magnitude);
  if (!Number.isSafeInteger(result)) throw new RangeError('Display value is outside the safe integer range.');
  return result;
}

function week(index) {
  if (!Number.isInteger(index) || index < 0 || index >= weeks.length) throw new RangeError('Invalid week.');
  return weeks[index];
}

export function metrics(index) {
  const [gain, intake] = week(index);
  return [gain, intake, hundredths(intake, gain)];
}

export function compare(from, to) {
  const [aGain, aIntake] = week(from);
  const [bGain, bIntake] = week(to);
  const fcrDifference = bIntake * aGain - aIntake * bGain;
  return {
    values: metrics(to), previous: metrics(from),
    deltas: [bGain - aGain, bIntake - aIntake, hundredths(fcrDifference, aGain * bGain)],
    reading: from === to ? 'equal' : fcrDifference < 0 ? 'lower' : fcrDifference > 0 ? 'higher' : 'equalRatio',
  };
}

export const dataBases = Object.freeze(['aligned', 'weighing', 'dry-matter']);

// The alternate conditions affect only the comparison week. Null is neither zero nor a rounded result.
export function compareWithBasis(from, to, basis = 'aligned') {
  if (!dataBases.includes(basis)) throw new RangeError('Unknown comparison basis.');
  const result = compare(from, to);
  if (from === to) return { ...result, basis: 'same' };
  if (basis === 'weighing') {
    return { ...result, deltas: [null, result.deltas[1], null], reading: 'basisWeighing', basis };
  }
  if (basis === 'dry-matter') {
    return { ...result, values: [result.values[0], null, null], deltas: [result.deltas[0], null, null], reading: 'basisMissing', basis };
  }
  return { ...result, basis };
}

export function formatMetric(value, lang, signed = false) {
  return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(value / 100);
}
