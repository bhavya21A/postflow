import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url),'utf8');
const app=read('App.jsx'), motion=read('LandingExperience.jsx'), css=read('landing-experience.css');
test('photographic hero preserves account entry and removes product mockup and branching',()=>{
  assert.match(app,/<h1 aria-label="One video\. Everywhere\.">/);
  assert.match(app,/<HeroMotion \/>/);
  assert.match(app,/<button className="pc-simple-google pc-clean-google" onClick=\{onEnter\}/);
  assert.doesNotMatch(app,/ProductShowcase|<video className="hero-video"/);
  assert.doesNotMatch(motion,/pc-flow-path|pc-hero-branches|Try the workflow|Replay demo|pc-shot-|pc-product-window/);
  for (const name of ['pc-coast.webp','pc-mountain.webp']) assert.ok(existsSync(new URL('../public/'+name,import.meta.url)));
});
test('opening aperture is time-bounded, decorative and cannot block input',()=>{
  assert.match(motion,/pc-opening-cutout/);
  assert.match(motion,/duration: 1\.15/);
  assert.match(motion,/2\.8\)/);
  assert.match(motion,/autoAlpha: 0/);
  assert.match(css,/\.pc-opening-cutout \{[^}]*pointer-events:none/s);
  assert.match(motion,/polygon\(evenodd/);
  assert.doesNotMatch(motion + css,/pc-liquid-lens|pc-liquid-wrap|pc-liquid-morph/);
  assert.doesNotMatch(motion,/fetch\(|supabase|\/api\//);
});
test('scroll-driven photo motion is scoped, reduced-motion accessible and responsive',()=>{
  assert.match(motion,/gsap\.matchMedia\(\)/);
  assert.match(motion,/prefers-reduced-motion: no-preference/);
  assert.match(motion,/scrub: \.7/);
  assert.match(motion,/clipPath:/);
  assert.match(motion,/return \(\) => context.revert\(\)/);
  assert.match(app,/autoRaf: false/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/@media\(max-width:480px\)/);
});

test('editorial redesign presents all four workflow stages and all supported destinations without app mockups',()=>{
  assert.match(motion,/const stageNotes = \[/);
  assert.match(motion,/onUpdate: syncStage, onRefresh: syncStage/);
  assert.match(motion,/name: 'Instagram'/);
  assert.match(motion,/name: 'YouTube'/);
  assert.match(motion,/name: 'Facebook'/);
  assert.match(app,/<ChannelFormatStory \/>/);
  assert.match(app,/<EditorialStamp\/>/);
  assert.match(css,/\.pc-format-image[^}]*aspect-ratio:9\/16/);
  assert.match(css,/\.pc-format-landscape \.pc-format-image[^}]*aspect-ratio:16\/9/);
  assert.match(css,/\.pc-stage-caption,\.pc-stage-progress \{display:none\}/);
  assert.doesNotMatch(motion,/fetch\(|supabase|\/api\//);
});

test('studio landing uses local creator photos, real capabilities and scoped styling',()=>{
  assert.match(app,/pc-obsidian-landing pc-studio-landing/);
  assert.match(app,/pc-studio-hero-image/);
  assert.match(app,/3<\/strong><span>Publishing destinations/);
  assert.match(app,/1<\/strong><span>Shared video source/);
  for (const name of ['pc-creator.webp','pc-editor.webp']) assert.ok(existsSync(new URL('../public/'+name,import.meta.url)));
  assert.match(css,/\.pc-studio-landing \.pc-obsidian-hero/);
  assert.match(css,/\.pc-studio-landing \.pc-obsidian-nav/);
});

test('landing motion adds real opt-in format and stage controls without publishing side effects',()=>{
  assert.match(motion,/aria-label="YouTube format preview"/);
  assert.match(motion,/aria-pressed=\{youtubeFormat === 'portrait'\}/);
  assert.match(motion,/setYoutubeFormat\('portrait'\)/);
  assert.match(motion,/aria-pressed=\{i === activeStage\}/);
  assert.match(motion,/onClick=\{\(\) => setActiveStage\(i\)\}/);
  assert.match(css,/pc-format-short-preview img/);
  assert.match(app,/pc-landing-scroll-progress/);
  assert.equal((motion.match(/const spark = hero\.querySelector/g) || []).length,1);
  assert.doesNotMatch(motion,/fetch\(|supabase|\/api\//);
});
