import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url),'utf8');
const app=read('App.jsx'), demo=read('LandingExperience.jsx'), css=read('landing-experience.css');
test('original hero video, exact headline and account entry remain intact',()=>{
  assert.match(app,/<video className="hero-video" src="https:\/\/media\.kolpusites\.com\/obsydian\/obsedian%20background%20video\.mp4" autoPlay muted loop playsInline preload="auto"/);
  assert.match(app,/<h1>One video\.<br\/><span>Everywhere\.<\/span><\/h1>/);
  assert.match(app,/<button className="pc-simple-google pc-clean-google" onClick=\{onEnter\}/);
  assert.doesNotMatch(css,/\.hero-video\s*\{/);
});
test('interactive walkthrough is sample-only with connected platform choices and replay',()=>{
  assert.match(demo,/Interactive demo · no real publishing/);
  assert.match(demo,/const \[step, setStep\] = useState\(0\)/);
  assert.match(demo,/checked=\{selected.includes\(d.id\)\} onChange=\{\(\) => toggle\(d.id\)\}/);
  assert.match(demo,/disabled=\{step === 1 && !selected.length\}/);
  assert.match(demo,/setStep\(0\)/);
  assert.doesNotMatch(demo,/fetch\(|supabase|\/api\//);
});
test('scroll motion is landing scoped, reverts on unmount and respects reduced motion',()=>{
  assert.match(app,/gsap\.matchMedia\(\)/);
  assert.match(app,/motion.add\('\(prefers-reduced-motion: no-preference\)'/);
  assert.match(app,/return \(\) => scope.revert\(\)/);
  assert.match(app,/return \(\) => motion.revert\(\)/);
  assert.match(app,/autoRaf: false/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/@media\(max-width:600px\)/);
});
