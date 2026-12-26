import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url),'utf8');
const app=read('App.jsx'), motion=read('LandingExperience.jsx'), css=read('landing-experience.css');
test('new kinetic hero preserves account entry and removes remote autoplay',()=>{
  assert.match(app,/<h1 aria-label="One video\. Everywhere\.">/);
  assert.match(app,/<HeroMotion \/>/);
  assert.doesNotMatch(app,/<video className="hero-video"/);
  assert.match(app,/<button className="pc-simple-google pc-clean-google" onClick=\{onEnter\}/);
});
test('scroll illustration is not an interactive demo or actual publishing',()=>{
  assert.match(motion,/pc-flow-upload-fill/);
  assert.equal([...motion.matchAll(/className="pc-flow-path"/g)].length,3);
  for (const name of ['Instagram','YouTube','Facebook']) assert.match(motion,new RegExp(name));
  assert.doesNotMatch(motion,/Try the workflow|Replay demo|<button|<input|fetch\(|supabase|\/api\//);
});
test('motion is scoped, cleaned up, responsive and reduced motion leaves all content visible',()=>{
  assert.match(motion,/gsap\.matchMedia\(\)/);
  assert.match(motion,/prefers-reduced-motion: no-preference/);
  assert.match(motion,/start: 'top 90%', end: 'top 18%', scrub: \.45/);
  assert.match(motion,/return \(\) => context.revert\(\)/);
  assert.match(motion,/return \(\) => motion.revert\(\)/);
  assert.match(app,/autoRaf: false/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/@media\(max-width:600px\)/);
});
