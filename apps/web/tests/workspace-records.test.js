import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const overview = read('overview.css');
const css = read('workspace-records.css');
const source = read('App.jsx');
const scopes = '.app-shell:is([data-page="library"],[data-page="history"],[data-page="terms"])';
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
};
const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('records screens share the exact Overview tokens in both themes', () => {
  for (const suffix of ['', '[data-theme="light"]']) {
    assert.ok(overview.includes(scopes+suffix+',\n.app-shell[data-page="overview"]'+suffix+' {'));
    const start = overview.indexOf('.app-shell[data-page="overview"]'+suffix+' {');
    const tokens = Object.fromEntries([...overview.slice(start,overview.indexOf('}',start)).matchAll(/(--[\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(([,key,value])=>[key,value]));
    for (const foreground of ['--pc-text','--pc-muted','--pc-subtle','--pc-accent-strong','--ov-success','--ov-warning','--ov-error','--ov-pending']) {
      for (const background of ['--pc-surface','--pc-surface-soft','--pc-bg']) assert.ok(contrast(tokens[foreground],tokens[background]) >= 4.5, foreground+' on '+background);
    }
  }
});
test('records form overrides neutralize forced light backgrounds and blue focus', () => {
  assert.ok(css.includes(scopes+' .page-content :is(input'));
  assert.match(css,/background:var\(--pc-surface\)!important;color:var\(--pc-text\)!important/);
  assert.match(css,/border-color:var\(--pc-accent\)!important;outline:2px solid var\(--pc-accent\)/);
  assert.match(read('create-post.css'),/background:transparent!important;color:var\(--pc-text\)!important/);
});
test('storage is not shown with invented usage and error states are distinct from empty states', () => {
  const library = source.slice(source.indexOf('function MediaLibrary'),source.indexOf('function PublishingHistory'));
  const history = source.slice(source.indexOf('function PublishingHistory'),source.indexOf('function EmptyPage'));
  const terms = source.slice(source.indexOf('function TermsAndStorage'),source.indexOf('function Settings'));
  assert.match(library,/const hasStorage = validStorage\(storage\)/);
  assert.match(library,/hasStorage && <><div className="storage-meter-track"/);
  assert.match(library,/error \? <section className="panel library-empty"/);
  assert.match(history,/error \? <section className="panel library-empty"/);
  assert.doesNotMatch(terms,/storage-meter-track/);
  assert.match(terms,/10 GB application limit/);
});
