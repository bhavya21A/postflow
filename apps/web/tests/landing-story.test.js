import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const app = read('App.jsx');
const story = read('LandingStorySections.jsx');
const css = read('landing-experience.css');

test('landing composition includes ribbon, cinematic footage, comparison and audience story', () => {
  for (const name of ['StaticRibbon','EditorialFilmSection','PublishingContrast','AudienceManifesto','LandingInteractions']) assert.ok(app.includes(name));
  assert.match(app, /<StaticRibbon \/>/);
  assert.match(app, /<EditorialFilmSection \/>/);
  assert.match(app, /<PublishingContrast \/>/);
  assert.match(app, /<AudienceManifesto \/>/);
  assert.match(app, /data-transition-from/);
});

test('ribbon remains a static SVG graphic and uses the approved message', () => {
  assert.match(story, /CREATE ONCE\. PUBLISH EVERYWHERE\./);
  assert.match(story, /<svg className="pc-ribbon-art"/);
  assert.doesNotMatch(story.slice(story.indexOf('export function StaticRibbon'), story.indexOf('function CinematicClip')), /gsap|animation|requestAnimationFrame/);
});

test('sample footage is lazy, muted, looped, and has a local poster fallback', () => {
  assert.match(story, /videos\.pexels\.com\/video-files\/7610982/);
  assert.match(story, /muted loop playsInline preload="none"/);
  assert.match(story, /poster="\/pc-editor\.webp"/);
  assert.match(story, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.match(story, /prefers-reduced-motion: reduce/);
  assert.match(story, /pexels\.com\/video\/editing-pictures-7610982/);
});

test('section transitions, cinematic reveals and magnetic buttons are scoped and accessible', () => {
  assert.match(app, /backgroundColor: section\.dataset\.transitionFrom/);
  assert.match(app, /scrollTrigger: \{ trigger: section/);
  assert.match(story, /gsap\.fromTo\(frame/);
  assert.match(story, /gsap\.fromTo\(result/);
  assert.match(story, /pointermove/);
  assert.match(story, /pointerleave/);
  assert.match(story, /prefers-reduced-motion/);
  assert.match(css, /\.pc-liquid-detail/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});

test('new sections use restrained imagery rather than a stock image grid', () => {
  const imageSources = [...story.matchAll(/src="(\/pc-[^"]+\.webp)"/g)].map(match => match[1]);
  assert.ok(imageSources.length <= 2);
  assert.match(story, /pc-film-side-still/);
  assert.match(css, /\.pc-film-frame \{[^}]*aspect-ratio:9\/16/s);
});
