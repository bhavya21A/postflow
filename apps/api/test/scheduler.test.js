import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSchedule,createScheduler} from '../src/scheduler.js';
const id='12345678-1234-1234-1234-123456789abc';
const account='12345678-1234-1234-1234-123456789acd';
const base={request_id:id,media_id:id,scheduled_at:'2026-12-31T10:00:00.000Z',destinations:[{platform:'instagram',payload:{connected_account_id:account,caption:'test',reel_type:'normal',user_id:'attacker',media_id:'wrong'}}]};
test('normalizes destinations; ignores injected ownership and credentials',()=>{
 const r=normalizeSchedule(base);assert.equal(r.p_destinations[0].payload.media_id,id);assert.equal(r.p_destinations[0].payload.user_id,undefined);
});
test('rejects duplicate destinations, trial reels, bad timestamp and invalid YouTube details',()=>{
 assert.throws(()=>normalizeSchedule({...base,destinations:[...base.destinations,...base.destinations]}));
 assert.throws(()=>normalizeSchedule({...base,destinations:[{platform:'instagram',payload:{...base.destinations[0].payload,reel_type:'trial'}}]}));
 assert.throws(()=>normalizeSchedule({...base,scheduled_at:'not a date'}));
 assert.throws(()=>normalizeSchedule({...base,destinations:[{platform:'youtube',payload:{connected_account_id:account,title:'',privacy_status:'public'}}]}));
});
test('dispatch supplies trusted user and captures outcome without replaying uncertain attempts',async()=>{
 const original=globalThis.fetch; const calls=[];const row={id,user_id:id,provider_account_id:'target',platform:'instagram',payload:base.destinations[0].payload};
 globalThis.fetch=async(url,opts)=>{calls.push([url,JSON.parse(opts.body||'{}')]);return url.includes('rpc/')?Response.json([row]):new Response(null,{status:204});};
 try {let dispatched=0;const scheduler=createScheduler({headers:()=>({}),publish:{instagram:async(req,env,cors,user)=>{dispatched++;assert.deepEqual(user,{id,scheduledProviderId:'target'});assert.equal(req.headers.get('Authorization'),null);return Response.json({error:'unknown'},{status:502});}}});await scheduler.run({SUPABASE_URL:'https://example.test'});assert.equal(dispatched,1);assert.equal(calls[1][1].status,'attention');}finally{globalThis.fetch=original;}
});
test('routes require authentication and cancel only own queued row',async()=>{
 const original=globalThis.fetch;let queried='';globalThis.fetch=async(url)=>{queried=url;return Response.json([]);};
 try {const noAuth=createScheduler({getUser:async()=>null});const req=new Request('https://example.test/api/scheduled-posts/'+id,{method:'DELETE'});assert.equal((await noAuth.route(req,{},{})).status,401);const auth=createScheduler({getUser:async()=>({id}),headers:()=>({})});assert.equal((await auth.route(req,{SUPABASE_URL:'https://example.test'},{})).status,409);assert.match(queried,/user_id=eq\./);assert.match(queried,/status=eq.scheduled/);}finally{globalThis.fetch=original;}
});
