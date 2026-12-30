import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import legacy from '../src/legacy.js';

const env={SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test-client',SUPABASE_SERVICE_ROLE_KEY:'test-server',ALLOWED_ORIGIN:'https://app.example.invalid',APNAFLOW_ACCESS_RULES_ENABLED:'false'};
const req=(path,method='GET')=>new Request('https://worker.example.invalid'+path,{method,headers:{Authorization:'Bearer mock'}});
const json=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
test('rollout disabled preserves legacy health and account list without new RPCs',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async url=>{
    if(String(url).endsWith('/auth/v1/user')) return json({id:'owner'});
    assert.match(String(url),/connected_accounts\?select=/);
    assert.doesNotMatch(String(url),/identity_verified_at/);
    return json([{id:'legacy-channel',status:'connected'}]);
  };
  const health=await worker.fetch(req('/health'),env);
  assert.deepEqual(await health.json(),await (await legacy.fetch(req('/health'),env)).json());
  assert.deepEqual(await (await worker.fetch(req('/api/accounts'),env)).json(),{accounts:[{id:'legacy-channel',status:'connected'}]});
});
test('rollout off cannot start trials or cleanup even if child flags are accidentally true',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async (url,init)=>{
    if(String(url).endsWith('/auth/v1/user')) return json({id:'owner'});
    assert.match(String(url),/apnaflow_entitlement$/);
    assert.equal(JSON.parse(init.body).p_start_trial,false);
    return json({status:'owner',has_access:true});
  };
  const unsafe={...env,SUBSCRIPTION_GATE_ENABLED:'true',MEDIA_RETENTION_ENABLED:'true'};
  assert.deepEqual(await (await worker.fetch(req('/api/entitlement'),unsafe)).json(),{status:'owner',has_access:true,gate_enabled:false});
  await worker.scheduled({},unsafe,{waitUntil(){assert.fail('cleanup cannot run when access rules are disabled');}});
});
test('new channel routes remain inactive when rollout is off',async ()=>{
  const result=await worker.fetch(req('/api/channel-choices/11111111-1111-1111-1111-111111111111'),env);
  assert.equal(result.status,501);
});
test('rollout on selects new implementation',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async url=>{
    if(String(url).endsWith('/auth/v1/user')) return json({id:'owner'});
    if(String(url).includes('connected_accounts?select=')) {
      assert.match(String(url),/identity_verified_at/);
      return json([{id:'legacy',status:'connected'}]);
    }
    assert.match(String(url),/apnaflow_meta_binding_status$/);
    return json({bound:false});
  };
  assert.deepEqual(await (await worker.fetch(req('/api/accounts'),{...env,APNAFLOW_ACCESS_RULES_ENABLED:'true'})).json(),{accounts:[{id:'legacy',status:'expired'}],meta_binding:{bound:false},instagram_authorization_methods:{unified:false,standalone:false,facebook_linked:false}});
});
