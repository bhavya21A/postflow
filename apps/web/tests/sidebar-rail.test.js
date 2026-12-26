import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/sidebar-rail.css',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const sidebar=app.slice(app.indexOf('function Sidebar('),app.indexOf('const OVERVIEW_STATUS'));
test('desktop rail has fixed width, viewport height and in-flow expand button',()=>{
  assert.match(css,/^\/\*[\s\S]*?\*\/\s*@media \(min-width:781px\)/);
  assert.match(css,/--rail-width:72px/);
  assert.match(css,/height:100dvh/);
  assert.match(css,/position:sticky/);
  assert.match(css,/\.sidebar\.collapsed \.sidebar-collapse-button \{\s*order:-2;\s*position:static;/);
  assert.match(css,/\.sidebar\.collapsed \.workspace-switch \{\s*order:-1;/);
  assert.match(css,/\.sidebar\.collapsed \.sidebar-brand \{\s*order:-3;/);
});
test('compact navigation uses uniform controls, accessible names, and selected states',()=>{
  assert.match(css,/--rail-control:44px/);
  assert.match(css,/width:var\(--rail-control\);\s*height:var\(--rail-control\)/);
  assert.match(css,/\.active::before/);
  assert.match(sidebar,/aria-expanded=\{!collapsed\}/);
  assert.match(sidebar,/aria-label=\{item.label\}/);
  assert.match(sidebar,/aria-label=\{p.name \+ " settings"\}/);
  assert.match(sidebar,/aria-label="Settings"/);
  assert.match(sidebar,/aria-current=\{page === "channel-" \+ p.id \? "page"/);
});
test('selecting a desktop destination does not reopen the rail; mobile still closes drawer',()=>{
  assert.match(app,/onClose=\{\(\) => \{ if \(window.innerWidth <= 780\) setSidebarCollapsed\(true\); \}\}/);
  assert.match(sidebar,/setPage\(item.id\); onClose\(\)/);
  assert.match(sidebar,/setPage\("channel-" \+ p.id\); onClose\(\)/);
  assert.match(sidebar,/setPage\('settings'\); onClose\(\)/);
});
