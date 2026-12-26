import test from 'node:test';
import assert from 'node:assert/strict';
import { workspaceSearch, publishingNotifications } from '../src/workspace-tools.js';

const media = [{id:'v1',filename:'Sunrise reel.mp4'},{id:'v2',filename:'Evening clip.mp4'}];
const history = [
  {id:'p1',created_at:'2026-12-26T11:00:00Z',platforms:[{title:'Sunrise Reel',platform:'instagram',job:{status:'published'}}],media:{filename:'Sunrise reel.mp4'}},
  {id:'p2',created_at:'2026-12-27T11:00:00Z',platforms:[{title:'Evening Clip',platform:'youtube',job:{status:'failed'}}]},
  {id:'p3',created_at:'2026-12-25T11:00:00Z',status:'draft',platforms:[]},
  {id:'p4',created_at:'2026-12-27T14:00:00Z',platforms:[{title:'Mixed',platform:'youtube',job:{status:'published'}},{platform:'facebook',job:{status:'failed'}}]},
];

test('search finds real saved media and publishing records case-insensitively', () => {
  const r = workspaceSearch('SUNRISE reel',media,history);
  assert.deepEqual(r.media.map(x=>x.id),['v1']);
  assert.deepEqual(r.posts.map(x=>x.id),['p1']);
  assert.equal(r.media[0].page,'library');
  assert.equal(r.posts[0].page,'history');
});
test('search supports workspace page aliases and excludes unrelated content', () => {
  assert.equal(workspaceSearch('dashboard').pages[0].page,'overview');
  assert.deepEqual(workspaceSearch('nonexistent',media,history),{pages:[],media:[],posts:[]});
  assert.equal(workspaceSearch('  ',media,history).pages.length,5);
});
test('notification list uses real publishing records, recent first, and excludes drafts', () => {
  const r = publishingNotifications(history);
  assert.deepEqual(r.map(x=>[x.id,x.status]),[['p4','partial'],['p2','failed'],['p1','published']]);
  assert.deepEqual(r[0].destinations,['youtube','facebook']);
  assert.deepEqual(publishingNotifications([]),[]);
});
