import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('src/App.jsx');
const landing = read('src/ApnaFlowLanding.jsx');
const css = read('src/apnaflow-landing.css');
const html = read('index.html');

test('ApnaFlow uses the supplied wordmarks, fonts, palette and browser icons', () => {
  assert.match(html, /<title>ApnaFlow — Upload\. Shape\. Publish\.<\/title>/);
  assert.match(landing, /apnaflow-horizontal-vermilion-carbon\.svg/);
  assert.match(landing, /apnaflow-horizontal-vermilion-white\.svg/);
  for (const color of ['#f34b32', '#111', '#fff', '#f5f2ed', '#fbd5cb']) assert.ok(css.includes(color));
  for (const name of [
    'apnaflow-horizontal-vermilion-carbon.svg', 'apnaflow-horizontal-vermilion-white.svg',
    'apnaflow-brandmark-carbon.svg', 'apnaflow-fluid-morph-carbon.svg',
    'ApnaFlowDisplay-Bold-Draft.woff2', 'BricolageGrotesque-Variable.woff2',
    'BricolageGrotesque-OFL.txt', 'favicon.svg', 'apple-touch-icon.png', 'creator-portrait.webp',
  ]) {
    assert.ok(existsSync(new URL('../public/apnaflow/' + name, import.meta.url)), name);
  }
});

test('the signed-out entry preserves Google sign-in and legal routes', () => {
  assert.match(app, /<ApnaFlowLanding onEnter=\{signIn\} busy=\{signInLoading\} configError=\{authError\}/);
  assert.match(landing, /<dialog ref=\{dialogRef\}/);
  assert.match(landing, /onClick=\{onEnter\} disabled=\{busy\}/);
  assert.match(landing, /configError && <p[^>]+role="alert"/);
  for (const path of ['/privacy-policy', '/terms-of-service']) {
    assert.ok(landing.includes('href="' + path + '"'));
    assert.ok(app.includes("legalPath === '" + path + "'"));
  }
});

test('workflow, channel formats and logo motion stay in the landing page', () => {
  for (const stage of ['Upload your video', 'Choose your channels', 'Write your captions', 'Review and publish']) {
    assert.ok(landing.includes(stage));
  }
  for (const destination of ['Instagram', 'YouTube', 'Facebook']) assert.ok(landing.includes(destination));
  assert.match(landing, /aria-label="YouTube format preview"/);
  assert.match(landing, /onClick=\{\(\) => setShort\(true\)\}/);
  assert.match(landing, /onClick=\{\(\) => setActive\(index\)\}/);
  assert.match(landing, /setTimeout\(\(\) => setPlaying\(false\), 3500\)/);
  assert.match(css, /\(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(landing, /fetch\(|supabase|\/api\//);
});
