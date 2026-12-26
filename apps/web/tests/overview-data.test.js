import test from 'node:test';
import assert from 'node:assert/strict';
import { activityBuckets, destinationOutcome, hasDraftMetadata, isConnectedAccount, postDate, postOutcome, recentPosts, validStorage } from '../src/overview-data.js';

const record = (statuses, fields = {}) => ({
  status: 'draft',
  platforms: statuses.map(status => ({job: status ? {status} : null})),
  ...fields,
});

test('published means all known destinations are successfully published', () => {
  assert.equal(postOutcome(record(['published','published'])), 'published');
  assert.equal(postOutcome(record(['published','failed'])), 'partial');
  assert.equal(postOutcome(record(['published','pending'])), 'partial');
  assert.equal(postOutcome(record(['published',null])), 'partial');
  assert.equal(postOutcome(record(['failed','failed'])), 'failed');
  assert.equal(postOutcome(record(['uploading','queued'])), 'pending');
  assert.equal(postOutcome(record([], {status:'draft'})), 'draft');
  assert.equal(postOutcome(record([], {status:'published'})), 'published');
  assert.equal(postOutcome(record([], {status:'unrecognized'})), 'unknown');
});

test('individual job status and active connections', () => {
  assert.equal(destinationOutcome({job:{status:'uploading'}}), 'pending');
  assert.equal(destinationOutcome({job:{status:'failed'}}), 'failed');
  assert.equal(destinationOutcome({job:null}), 'unknown');
  assert.equal(isConnectedAccount({status:'CONNECTED'}), true);
  assert.equal(isConnectedAccount({status:'expired'}), false);
});

test('activity buckets use local calendar dates and never count drafts as publication', () => {
  const now = new Date(2026,11,27,14);
  const today = new Date(2026,11,27,10).toISOString();
  const yesterday = new Date(2026,11,26,12).toISOString();
  const older = new Date(2026,11,20,12).toISOString();
  const history = [
    record(['published'],{created_at:today}),
    record(['published','failed'],{created_at:today}),
    record(['pending'],{created_at:yesterday}),
    record([], {created_at:today}),
    record(['published'],{created_at:older}),
    record(['published'],{created_at:'invalid'}),
  ];
  const buckets = activityBuckets(history,2,now);
  assert.deepEqual(buckets.map(({published,attention,pending})=>({published,attention,pending})),[
    {published:0,attention:0,pending:1},{published:1,attention:1,pending:0}
  ]);
  assert.equal(postDate({created_at:'invalid'}),null);
  assert.equal(recentPosts([{id:1,created_at:yesterday},{id:2,created_at:today}])[0].id,2);
});

test('draft metadata ignores empty defaults and recognizes media-only saved drafts', () => {
  assert.equal(hasDraftMetadata({title:' ',selected:['instagram'],privacyStatus:'public'}),false);
  assert.equal(hasDraftMetadata({uploadedMediaId:'media-1'}),true);
  assert.equal(hasDraftMetadata({fileName:'video.mp4'}),true);
  assert.equal(hasDraftMetadata(null),false);
});

test('storage is displayed only with verified numeric usage and limit', () => {
  assert.equal(validStorage({used_bytes:0,limit_bytes:100}),true);
  assert.equal(validStorage({used_bytes:100,limit_bytes:100}),true);
  assert.equal(validStorage({used_bytes:'0',limit_bytes:100}),false);
  assert.equal(validStorage({used_bytes:1,limit_bytes:0}),false);
  assert.equal(validStorage(null),false);
});
