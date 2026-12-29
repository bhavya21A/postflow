import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/membership.js';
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


const oauthEnv={...env,OAUTH_STATE_SECRET:'local-test-state',TOKEN_ENCRYPTION_KEY:'local-test-encryption',META_APP_ID:'123',META_APP_SECRET:'local-test-secret',META_USER_LOGIN_CONFIG_ID:'user-token-config',GOOGLE_CLIENT_ID:'google-test-client',GOOGLE_CLIENT_SECRET:'local-test-google-secret',APP_URL:'https://app.example.invalid'};
const verifiedUser={id:userId,identities:[{provider:'google',provider_id:'google-sub-A',identity_data:{sub:'google-sub-A',email_verified:true}}]};
function oauthStub(t,handler) {
  const original=globalThis.fetch;
  globalThis.fetch=async (url,init={})=>{
    const address=String(url);
    if(address.endsWith('/auth/v1/user')) return response(verifiedUser);
    return handler(new URL(address),init);
  };
  t.after(()=>{globalThis.fetch=original;});
}
async function oauthRoundTrip(platform,overrides={}) {
  const started=await worker.fetch(req('/oauth/'+platform+'/start','POST'),{...oauthEnv,...overrides});
  assert.equal(started.status,200);
  const data=await started.json();
  const oauthUrl=new URL(data.authorization_url);
  const cookie=started.headers.get('set-cookie').split(';')[0];
  const callbackUrl=new URL(platform==='youtube'?'/oauth/google/callback':'/oauth/meta/callback','https://worker.example.invalid');
  callbackUrl.searchParams.set('state',oauthUrl.searchParams.get('state'));
  callbackUrl.searchParams.set('code','test-code');
  return {oauthUrl, result:await worker.fetch(new Request(callbackUrl,{headers:{Cookie:cookie}}),{...oauthEnv,...overrides})};
}
function redirectResult(result){return new URL(result.headers.get('location')).searchParams.get('connection');}

test('different Google account is rejected before looking up any YouTube channel',async t=>{
  oauthStub(t,(url)=>{
    if(url.hostname==='oauth2.googleapis.com')return response({access_token:'google-token',refresh_token:'refresh'});
    if(url.hostname==='openidconnect.googleapis.com')return response({sub:'google-sub-B',email_verified:true});
    assert.fail('Mismatched Google identity must not query or save a channel');
  });
  const {oauthUrl,result}=await oauthRoundTrip('youtube');
  assert.equal(oauthUrl.searchParams.get('login_hint'),'google-sub-A');
  assert.match(oauthUrl.searchParams.get('scope'),/openid/);
  assert.equal(redirectResult(result),'youtube_google_account_mismatch');
});
test('verified same-Google YouTube channel passes identity into the database RPC',async t=>{
  let saved=false;
  oauthStub(t,(url,init)=>{
    if(url.hostname==='oauth2.googleapis.com')return response({access_token:'google-token',refresh_token:'refresh',expires_in:3600});
    if(url.hostname==='openidconnect.googleapis.com')return response({sub:'google-sub-A',email_verified:true});
    if(url.hostname==='youtube.googleapis.com')return response({items:[{id:'UC123',snippet:{title:'Test channel'}}]});
    assert.ok(url.pathname.endsWith('/rpc/apnaflow_connect_channel'));
    const body=JSON.parse(init.body);
    assert.equal(body.p_platform,'youtube');
    assert.equal(body.p_login_id,'google-sub-A');
    assert.equal(body.p_user_id,userId);
    assert.notEqual(body.p_access_token_ciphertext,'google-token');
    saved=true;
    return response({id:accountId});
  });
  const {result}=await oauthRoundTrip('youtube');
  assert.equal(redirectResult(result),'youtube_connected');assert.ok(saved);
});
test('Meta refuses to connect using the legacy system-user configuration',async t=>{
  oauthStub(t,()=>assert.fail('Unexpected request'));
  const result=await worker.fetch(req('/oauth/instagram/start','POST'),{...oauthEnv,META_USER_LOGIN_CONFIG_ID:''});
  assert.equal(result.status,503);
  assert.equal((await result.json()).error,'meta_user_login_not_configured');
});
test('Meta system-user token cannot prove the personal Meta login',async t=>{
  oauthStub(t,(url)=>{
    if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
    if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,type:'SYSTEM_USER',app_id:'123',user_id:'system-user'}});
    assert.fail('System user must never be used for channel discovery');
  });
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'meta_identity_unverified');
});
function metaProviderStub(t,{rpcError=null,platform='instagram',contentTask='CREATE_CONTENT'}={}) {
  let staged;
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
    if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,type:'USER',app_id:'123',user_id:'meta-A',scopes:['pages_show_list','pages_read_engagement','pages_manage_posts','instagram_basic','instagram_content_publish']}});
    if(url.pathname.endsWith('/me/accounts'))return response({data:[
      {id:'page-1',name:'Test page',tasks:[contentTask],access_token:'page-token',instagram_business_account:{id:'ig-1',username:'test-ig'}},
      {id:'page-2',name:'Not publishable',tasks:['ANALYZE'],access_token:'page-token2',instagram_business_account:{id:'ig-2',username:'other-ig'}}
    ]});
    if(url.pathname.endsWith('/me'))return response({id:'meta-A',name:'Test Meta'});
    assert.ok(url.pathname.endsWith('/rpc/apnaflow_stage_choices'));
    staged=JSON.parse(init.body);
    assert.equal(staged.p_login_id,'meta-A');assert.equal(staged.p_meta_app_id,'123');assert.equal(staged.p_platform,platform);
    assert.equal(staged.p_candidates.length,1);
    assert.equal(staged.p_candidates[0].provider_account_id,platform==='instagram'?'ig-1':'page-1');
    assert.notEqual(staged.p_candidates[0].access_token_ciphertext,'meta-token');
    return rpcError?new Response(JSON.stringify({message:rpcError}),{status:400}):response({id:accountId});
  });
  return ()=>staged;
}
test('Instagram requires explicit confirmation even with only one authorized asset',async t=>{
  const staged=metaProviderStub(t);
  const {oauthUrl,result}=await oauthRoundTrip('instagram');
  assert.equal(oauthUrl.searchParams.get('config_id'),'user-token-config');
  assert.equal(redirectResult(result),'select_channel:'+accountId);
  assert.ok(staged());
});
test('Facebook uses same Meta authorization and rejects a different locked login',async t=>{
  const staged=metaProviderStub(t,{rpcError:'meta_account_locked',platform:'facebook'});
  const {result}=await oauthRoundTrip('facebook');
  assert.equal(redirectResult(result),'meta_account_locked');
  assert.ok(staged());
});
test('a Meta login previously claimed by a different Google user is rejected',async t=>{
  metaProviderStub(t,{rpcError:'meta_account_already_claimed',platform:'instagram'});
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'meta_account_already_claimed');
});
test('legacy unverified connections appear as reconnect required, not connected',async t=>{
  oauthStub(t,(url)=>{
    if(url.pathname.endsWith('/connected_accounts'))return response([{id:accountId,platform:'instagram',status:'connected',identity_verified_at:null}]);
    if(url.pathname.endsWith('/rpc/apnaflow_meta_binding_status'))return response({bound:false});
    assert.fail('Unexpected request');
  });
  const result=await worker.fetch(req('/api/accounts'),oauthEnv);
  assert.equal(result.status,200);
  const data=await result.json();
  assert.equal(data.accounts[0].status,'expired');
  assert.deepEqual(data.meta_binding,{bound:false});
});

for(const contentTask of ['PROFILE_PLUS_CREATE_CONTENT','PROFILE_PLUS_FULL_CONTROL']) {
  for(const platform of ['instagram','facebook']) {
    test(platform+' accepts New Pages Experience '+contentTask+' but excludes read-only pages',async t=>{
      const staged=metaProviderStub(t,{platform,contentTask});
      const {result}=await oauthRoundTrip(platform);
      assert.equal(redirectResult(result),'select_channel:'+accountId);
      assert.ok(staged());
    });
  }
}
test('Meta rejects missing tasks and read-only New Pages Experience tasks',async t=>{
  oauthStub(t,(url)=>{
    if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
    if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,type:'USER',app_id:'123',user_id:'meta-A',scopes:['pages_show_list','pages_read_engagement','pages_manage_posts','instagram_basic','instagram_content_publish']}});
    if(url.pathname.endsWith('/me/accounts'))return response({data:[
      {id:'page-1',access_token:'page-token',instagram_business_account:{id:'ig-1'}},
      {id:'page-2',tasks:['PROFILE_PLUS_ANALYZE','PROFILE_PLUS_ADVERTISE'],access_token:'page-token',instagram_business_account:{id:'ig-2'}}
    ]});
    if(url.pathname.endsWith('/me'))return response({id:'meta-A'});
    assert.fail('Must not stage unauthorized assets');
  });
  const {result}=await oauthRoundTrip('facebook');
  assert.equal(redirectResult(result),'facebook_no_publishable_pages');
});
