import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/create-post.css', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const composer = source.slice(source.indexOf('function CreatePost'), source.indexOf('function Accounts'));
const luminance = hex => {
  const rgb = hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
};
const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('composer palette meets WCAG AA for text and primary action', () => {
  for (const theme of [css.match(/\[data-page="create"\] \{([^}]+)}/)[1], css.match(/\[data-theme="light"\] \{([^}]+)}/)[1]]) {
    const token = key => theme.match(new RegExp('--pc-'+key+':(#[a-f0-9]{6})'))[1];
    for (const bg of ['bg','surface','surface-soft']) for (const fg of ['text','muted','subtle','accent-strong']) assert.ok(contrast(token(bg),token(fg))>=4.5, fg+' on '+bg);
    assert.ok(contrast(token('accent'),token('accent-ink'))>=4.5);
  }
});
test('legacy forced light form styles are explicitly neutralized', () => {
  assert.match(css,/background:var\(--pc-surface\)!important;color:var\(--pc-text\)!important/);
  assert.match(css,/background:transparent!important;color:var\(--pc-text\)!important/);
});
test('composer has one video preview and final publishing is isolated to review', () => {
  assert.equal((composer.match(/<video /g)||[]).length,1);
  assert.match(composer,/\['Video', 'Destinations', 'Content', 'Review & publish'\]/);
  assert.match(composer,/step < 3 \? <button[^>]*Continue|step < 3 \? <button/);
  assert.match(composer,/onClick=\{requestPublish\} disabled=\{busy \|\| !file \|\| !allConnected/);
  assert.match(composer,/if \(selected.length === 1 && selected\[0\] === 'instagram'\)/);
});
