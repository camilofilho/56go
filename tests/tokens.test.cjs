const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function readTokens() {
  const css = fs.readFileSync(path.join(__dirname, '..', 'site', 'css', 'tokens.css'), 'utf8');
  const tok = {};
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tok[m[1]] = m[2].trim();
  return tok;
}
function lum(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('brand colors are the logo colors', () => {
  const tok = readTokens();
  assert.equal(tok['--c-red'].toLowerCase(), '#ff002f');
  assert.equal(tok['--c-blue'].toLowerCase(), '#127eff');
  assert.equal(tok['--c-ink'].toLowerCase(), '#414345');
});

test('text and button color pairs meet AA contrast', () => {
  const tok = readTokens();
  assert.ok(ratio(tok['--c-ink'], tok['--c-bg']) >= 4.5, 'ink on bg');
  assert.ok(ratio(tok['--c-ink-soft'], tok['--c-bg']) >= 4.5, 'soft ink on bg');
  assert.ok(ratio('#ffffff', tok['--c-red']) >= 3, 'white on red');
  assert.ok(ratio(tok['--c-blue-text'], tok['--c-bg']) >= 4.5, 'link blue on bg');
});
