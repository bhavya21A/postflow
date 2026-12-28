import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
const userId = '11111111-1111-1111-1111-111111111111';
const accountId = '22222222-2222-2222-2222-222222222222';
const env = { SUPABASE_URL:'https://example.invalid', SUPABASE_PUBLISHABLE_KEY:'test-client', SUPABASE_SERVICE_ROLE_KEY:'test-server', ALLOWED_ORIGIN:'https://app.example.invalid' };
const response = value => new Response(JSON.stringify(value), {headers:{'Content-Type':'application/json'}});
const req = (path,method='GET',extra={}) => new Request('https://worker.example.invalid'+path,{method,headers:{Authorization:'Bearer fake-token',...extra}});
function stub(t,handler) {
  const original=globalThis.fetch;
  globalThis.fetch=async (url,init={}) => {
    if (String(url).endsWith('/auth/v1/user')) return response({id:userId});
    return handler(String(url),init);
  };
  t.after(()=>{globalThis.fetch=original;});
}
test('preview status never starts a trial and does not force a paid gate',async t=>{
  stub(t,(url,init)=>{
    assert.ok(url.endsWith('/rpc/apnaflow_entitlement'));
    assert.deepEqual(JSON.parse(init.body),{p_user_id:userId,p_start_trial:false});
    return response({status:'not_started',has_access:false});
  });
  const result=await worker.fetch(req('/api/entitlement'),env);
  assert.deepEqual(await result.json(),{status:'not_started',has_access:true,gate_enabled:false});
});
test('activated gate blocks expired customers before channel mutation',async t=>{
  stub(t,(url,init)=>{
    assert.ok(url.endsWith('/rpc/apnaflow_entitlement'));
    assert.deepEqual(JSON.parse(init.body),{p_user_id:userId,p_start_trial:true});
    return response({status:'expired',has_access:false});
  });
  const result=await worker.fetch(req('/api/accounts/'+accountId,'DELETE'),{...env,SUBSCRIPTION_GATE_ENABLED:'true'});
  assert.equal(result.status,402);
});
test('owner access is allowed and disconnect uses authenticated user ID',async t=>{
  let disconnected=false;
  stub(t,(url,init)=>{
    if(url.endsWith('/rpc/apnaflow_entitlement'))return response({status:'owner',has_access:true});
    assert.ok(url.endsWith('/rpc/apnaflow_disconnect_channel'));
    assert.deepEqual(JSON.parse(init.body),{p_user_id:userId,p_account_id:accountId});
    disconnected=true;
    return response({ok:true});
  });
  const result=await worker.fetch(req('/api/accounts/'+accountId,'DELETE'),{...env,SUBSCRIPTION_GATE_ENABLED:'true'});
  assert.equal(result.status,200);assert.ok(disconnected);
});
test('channel claim conflict is not treated as success',async t=>{
  stub(t,()=>new Response(JSON.stringify({message:'channel_already_claimed'}),{status:400}));
  const request=new Request('https://worker.example.invalid/api/channel-choices/'+accountId,{method:'POST',headers:{Authorization:'Bearer fake-token','Content-Type':'application/json'},body:JSON.stringify({provider_account_id:'provider-account'})});
  const result=await worker.fetch(request,env);
  assert.equal(result.status,409);
  assert.equal((await result.json()).error,'channel_already_claimed');
});
test('manual deletion refuses active publishing job without deleting R2 object',async t=>{
  stub(t,()=>new Response(JSON.stringify({message:'media_has_pending_jobs'}),{status:400}));
  const result=await worker.fetch(req('/api/media/'+accountId,'DELETE'),{...env,MEDIA_BUCKET:{delete:()=>assert.fail('R2 delete must not run')}});
  assert.equal(result.status,409);
});
test('scheduled retention does nothing by default',async()=>{
  const tasks=[];
  await worker.scheduled({}, {...env,MEDIA_BUCKET:{}},{waitUntil:p=>tasks.push(p)});
  await Promise.all(tasks);
});
test('shared storage preflight rejects a bucket already at the 100 GiB cap',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>response({id:userId});
  try{
    const result=await worker.fetch(req('/api/media','POST',{'Content-Type':'video/mp4','X-File-Size':'1'}),{...env,MEDIA_BUCKET:{list:async()=>({objects:[{size:100*1024**3}],truncated:false})}});
    assert.equal(result.status,413);
  } finally{globalThis.fetch=original;}
});
