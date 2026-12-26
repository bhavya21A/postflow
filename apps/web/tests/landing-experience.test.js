import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url),'utf8');
const app=read('App.jsx'), motion=read('LandingExperience.jsx'), css=read('landing-experience.css');
test('product-led hero preserves account entry, no autoplay video or branching diagram',()=>{
  assert.match(app,/<h1 aria-label="One video\. Everywhere\.">/);
  assert.match(app,/<ProductShowcase \/>/);
  assert.doesNotMatch(app,/<video className="hero-video"/);
  assert.match(app,/<button className="pc-simple-google pc-clean-google" onClick=\{onEnter\}/);
  assert.doesNotMatch(motion,/pc-flow-path|pc-hero-branches|Try the workflow|Replay demo/);
});
test('product illustration mirrors existing publishing workflow without invoking APIs',()=>{
  assert.match(motion,/illustrated with sample content/);
  assert.match(motion,/pc-shot-destinations/);
  assert.match(motion,/pc-workflow-editorial/);
  assert.equal([...motion.matchAll(/name: '(Video|Destinations|Content|Review & publish)'/g)].length,4);
  assert.doesNotMatch(motion,/<button|<input|fetch\(|supabase|\/api\//);
  assert.match(read('landing-photo.js'),/data:image\/webp;base64,/);
});
test('landing palette, clean scroll transitions and reduced motion are scoped',()=>{
  assert.match(motion,/gsap\.matchMedia\(\)/);
  assert.match(motion,/prefers-reduced-motion: no-preference/);
  assert.match(motion,/scrollTrigger:/);
  assert.match(motion,/return \(\) => context.revert\(\)/);
  assert.match(app,/autoRaf: false/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/--lp-paper:#f4f0e8/);
  assert.match(css,/@media\(max-width:480px\)/);
});
