import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/overview.css', import.meta.url), 'utf8');
const readTokens = selector => {
  const start = css.indexOf(selector + ' {');
  assert.ok(start >= 0, selector);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(([,token,color]) => [token,color]));
};
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(value => parseInt(value,16)/255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126*rgb[0] + .7152*rgb[1] + .0722*rgb[2];
};
const contrast = (a,b) => {
  const one = luminance(a), two = luminance(b);
  return (Math.max(one,two)+.05)/(Math.min(one,two)+.05);
};
for (const [name,selector] of [
  ['dark','.app-shell[data-page="overview"]'],
  ['light','.app-shell[data-page="overview"][data-theme="light"]'],
]) {
  test(name + ' Overview text, status and action tokens meet 4.5:1 contrast', () => {
    const t = readTokens(selector);
    for (const foreground of ['--pc-text','--pc-muted','--pc-subtle','--pc-accent-strong']) {
      for (const background of ['--pc-bg','--pc-sidebar','--pc-surface','--pc-surface-soft']) {
        const ratio = contrast(t[foreground],t[background]);
        assert.ok(ratio >= 4.5, name + ' ' + foreground + ' on ' + background + ': ' + ratio.toFixed(2));
      }
    }
    for (const foreground of ['--ov-success','--ov-warning','--ov-error','--ov-pending']) {
      const ratio = contrast(t[foreground],t['--pc-surface']);
      assert.ok(ratio >= 4.5, foreground + ': ' + ratio.toFixed(2));
    }
    assert.ok(contrast(t['--pc-accent-ink'],t['--pc-accent']) >= 4.5);
  });
}

test('shared sidebar explicitly uses theme text for the workspace name and account name', () => {
  assert.match(css,/\.app-shell \.sidebar \.workspace-switch b,\s*\.app-shell \.sidebar \.user-row \.user-identity b,\s*\.app-shell \.sidebar \.help-card b\s*\{\s*color: var\(--pc-text\);/);
});
