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
test('Meta starts separate consent with optional business asset discovery permission',async t=>{
  oauthStub(t,()=>assert.fail('Unexpected request'));
  for(const [platform,scopes] of [['facebook','pages_show_list,pages_read_engagement,pages_manage_posts,business_management'],['instagram','pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish,business_management']]) {
    const result=await worker.fetch(req('/oauth/'+platform+'/start','POST'),{...oauthEnv,META_USER_LOGIN_CONFIG_ID:'',META_INSTAGRAM_CONFIG_ID:'legacy'});
    assert.equal(result.status,200);
    const url=new URL((await result.json()).authorization_url);
    assert.equal(url.searchParams.get('config_id'),null);
    assert.equal(url.searchParams.get('scope'),scopes);
    assert.equal(url.searchParams.get('client_id'),'123');
    assert.equal(url.searchParams.get('auth_type'),'rerequest');
  }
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
  assert.equal(oauthUrl.searchParams.get('config_id'),null);
  assert.match(oauthUrl.searchParams.get('scope'),/instagram_content_publish/);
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

function directGrantStub(t,{platform='instagram',directIg=false,denyQuota=false,wrongPage=false,wrongApp=false,wrongUser=false,missingGrant=false,wrongMeta=false,listedPage=false}={}) {
  const pageId='123456789012345',igId='178901234567890';
  let staged,queried=[];
  const granted=[
    {scope:'pages_show_list',target_ids:directIg?[]:[pageId]},
    {scope:'pages_read_engagement',target_ids:directIg?[]:[pageId]},
    {scope:'pages_manage_posts',target_ids:missingGrant?[]:[pageId]},
    {scope:'instagram_basic',target_ids:[directIg?igId:pageId]},
    {scope:'instagram_content_publish',target_ids:missingGrant?[]:[directIg?igId:pageId]}
  ];
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
    if(url.pathname.endsWith('/debug_token')) {
      if(url.searchParams.get('input_token')==='page-token')return response({data:{is_valid:true,type:'PAGE',app_id:wrongApp?'999':'123',user_id:wrongUser?'meta-B':'meta-A',profile_id:wrongPage?'999':pageId,scopes:['pages_manage_posts']}});
      return response({data:{is_valid:true,type:'USER',app_id:'123',user_id:'meta-A',scopes:['pages_show_list','pages_read_engagement','pages_manage_posts','instagram_basic','instagram_content_publish'],granular_scopes:granted}});
    }
    if(url.pathname.endsWith('/me/accounts'))return response({data:listedPage?[{id:pageId,instagram_business_account:{id:igId,username:'test_creator'}}]:[]});
    if(url.pathname.endsWith('/me'))return response({id:init.headers?.Authorization==='Bearer page-token'?pageId:(wrongMeta?'meta-B':'meta-A')});
    if(url.pathname.endsWith('/'+pageId)){queried.push(pageId);return response({id:pageId,name:'Linked test page',access_token:'page-token',instagram_business_account:{id:igId,username:'test_creator'}});}
    if(url.pathname.endsWith('/'+igId)){queried.push(igId);return response({id:igId,username:'test_creator',name:'Test creator'});}
    if(url.pathname.endsWith('/'+igId+'/content_publishing_limit'))return denyQuota?new Response(JSON.stringify({error:{message:'permission denied'}}),{status:403}):response({data:[{quota_usage:0,config:{quota_total:100}}]});
    if(url.pathname.endsWith('/rpc/apnaflow_stage_choices')){
      staged=JSON.parse(init.body);
      assert.equal(staged.p_login_id,'meta-A');
      assert.equal(staged.p_meta_app_id,'123');
      assert.equal(staged.p_platform,platform);
      assert.deepEqual(staged.p_candidates.map(c=>c.provider_account_id),[platform==='instagram'?igId:pageId]);
      assert.notEqual(staged.p_candidates[0].access_token_ciphertext,'page-token');
      assert.notEqual(staged.p_candidates[0].access_token_ciphertext,'meta-token');
      return response({id:accountId});
    }
    assert.fail('Unexpected request: '+url.pathname);
  });
  return ()=>({staged,queried});
}
test('zero listed Pages: explicitly granted Page resolves the linked Instagram creator without Facebook CREATE_CONTENT task',async t=>{
  const state=directGrantStub(t);
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'select_channel:'+accountId);
  assert.ok(state().staged);
});
test('zero listed Pages: explicit Instagram publishing target can authorize direct professional account',async t=>{
  const state=directGrantStub(t,{directIg:true});
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'select_channel:'+accountId);
  assert.ok(state().staged);
});
test('zero listed Pages: direct Instagram target refused if read-only publishing preflight fails',async t=>{
  const state=directGrantStub(t,{directIg:true,denyQuota:true});
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'instagram_no_accounts');
  assert.equal(state().staged,undefined);
});
test('zero listed Pages: explicitly granted Facebook Page token is verified before staging',async t=>{
  const state=directGrantStub(t,{platform:'facebook'});
  const {result}=await oauthRoundTrip('facebook');
  assert.equal(redirectResult(result),'select_channel:'+accountId);
  assert.ok(state().staged);
});
for(const condition of ['wrongPage','wrongApp','wrongUser','missingGrant','wrongMeta']){
  test('direct Page discovery rejects '+condition,async t=>{
    const state=directGrantStub(t,{platform:'facebook',[condition]:true});
    const {result}=await oauthRoundTrip('facebook');
    assert.equal(redirectResult(result),condition==='wrongMeta'?'meta_identity_unverified':'facebook_no_publishable_pages');
    assert.equal(state().staged,undefined);
    if(condition==='missingGrant'||condition==='wrongMeta')assert.deepEqual(state().queried,[]);
  });
}
test('no explicit asset grants: zero listed Pages never triggers guessed Page or Instagram lookup',async t=>{
  const state=directGrantStub(t,{platform:'instagram',directIg:true,missingGrant:true});
  const {result}=await oauthRoundTrip('instagram');
  assert.equal(redirectResult(result),'meta_business_permission_missing');
  assert.deepEqual(state().queried,[]);
  assert.equal(state().staged,undefined);
});

for(const platform of ['facebook','instagram']) {
  for(const granted of [false,true]) {
    test(platform+' empty business-owned Page discovery reports whether optional permission was granted ('+granted+')',async t=>{
      oauthStub(t,(url)=>{
        if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
        if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,type:'USER',app_id:'123',user_id:'meta-A',scopes:['pages_show_list','pages_read_engagement','pages_manage_posts','instagram_basic','instagram_content_publish',...(granted?['business_management']:[])]}});
        if(url.pathname.endsWith('/me/accounts'))return response({data:[]});
        if(url.pathname.endsWith('/me'))return response({id:'meta-A'});
        assert.fail('No unauthorized asset lookup: '+url.pathname);
      });
      const {result}=await oauthRoundTrip(platform);
      assert.equal(redirectResult(result),granted?(platform==='facebook'?'facebook_no_publishable_pages':'instagram_no_accounts'):'meta_business_permission_missing');
    });
  }
}

test('enabled retention selects 30-day-expired objects, deletes claimed media, and defers busy media',async t=>{
  const old='33333333-3333-3333-3333-333333333333';
  const busy='44444444-4444-4444-4444-444444444444';
  const deleted=[],updated=[],claims=[];
  stub(t,(url,init)=>{
    const u=new URL(url);
    if(u.pathname.endsWith('/media_files') && !init.method){
      const filter=u.searchParams.get('or');
      const cutoff=filter.match(/created_at\.lte\.([^)]*)/)[1];
      assert.ok(Math.abs(Date.parse(cutoff)-(Date.now()-30*86400000))<5000);
      assert.match(filter,/status\.eq\.deleting/);
      return response([{id:old},{id:busy}]);
    }
    if(u.pathname.endsWith('/rpc/apnaflow_claim_media_delete')){
      const body=JSON.parse(init.body);
      assert.equal(body.p_user_id,null);
      assert.equal(body.p_expired_only,true);
      claims.push(body.p_media_id);
      if(body.p_media_id===busy)return new Response(JSON.stringify({message:'media_has_pending_jobs'}),{status:400});
      return response({id:old,user_id:userId,object_key:'old-test-object'});
    }
    assert.equal(init.method,'PATCH');
    assert.equal(u.searchParams.get('id'),'eq.'+old);
    assert.equal(u.searchParams.get('status'),'eq.deleting');
    assert.deepEqual(JSON.parse(init.body),{status:'deleted'});
    updated.push(old);
    return response({});
  });
  const tasks=[];
  await worker.scheduled({cron:'0 * * * *'}, {...env,MEDIA_RETENTION_ENABLED:'true',MEDIA_BUCKET:{delete:async key=>deleted.push(key)}},{waitUntil:p=>tasks.push(p)});
  await Promise.all(tasks);
  assert.deepEqual(claims,[old,busy]);
  assert.deepEqual(deleted,['old-test-object']);
  assert.deepEqual(updated,[old]);
});

const standaloneEnv={...oauthEnv,INSTAGRAM_STANDALONE_ENABLED:'true',INSTAGRAM_APP_ID:'456',INSTAGRAM_APP_SECRET:'test-instagram-secret'};
const directScopes=['instagram_business_basic','instagram_business_content_publish'];
test('standalone Instagram is gated until credentials and explicit rollout exist',async()=>{
  const result=await worker.fetch(req('/oauth/instagram-standalone/start','POST'),oauthEnv);
  assert.equal(result.status,503);
  assert.equal((await result.json()).error,'instagram_standalone_unavailable');
});
async function standaloneRoundTrip({wrongCookie=false}={}){
  const start=await worker.fetch(req('/oauth/instagram-standalone/start','POST'),standaloneEnv);
  assert.equal(start.status,200);
  const login=new URL((await start.json()).authorization_url);
  assert.equal(login.hostname,'www.instagram.com');
  assert.equal(login.searchParams.get('enable_fb_login'),'false');
  assert.equal(login.searchParams.get('scope'),directScopes.join(','));
  const callback=new URL(login.searchParams.get('redirect_uri'));
  callback.searchParams.set('state',login.searchParams.get('state'));
  callback.searchParams.set('code','fake-code');
  return worker.fetch(new Request(callback,{headers:{Cookie:wrongCookie?'wrong':start.headers.get('set-cookie').split(';')[0]}}),standaloneEnv);
}
function standaloneStub(t,{wrongIdentity=false,missingScope=false,rpcError=null}={}){
  let staged;
  oauthStub(t,(url,init)=>{
    if(url.hostname==='api.instagram.com'){
      assert.equal(init.method,'POST');
      assert.equal(init.body.get('client_id'),'456');
      assert.equal(init.body.get('code'),'fake-code');
      return response({data:[{access_token:'short-token',user_id:'10001',permissions:missingScope?directScopes[0]:directScopes.join(',')}]});
    }
    if(url.hostname==='graph.instagram.com'&&url.pathname==='/access_token')return response({access_token:'long-token',expires_in:5184000});
    if(url.hostname==='graph.instagram.com'&&url.pathname.endsWith('/me')){
      assert.equal(init.headers.Authorization,'Bearer long-token');
      return response({id:wrongIdentity?'10009':'10001',user_id:'17800000000000001',username:'test_ig',name:'Test',account_type:'MEDIA_CREATOR'});
    }
    if(url.pathname.endsWith('/rpc/apnaflow_stage_choices')){
      staged=JSON.parse(init.body);
      assert.equal(staged.p_login_id,'17800000000000001');
      assert.equal(staged.p_meta_app_id,'instagram-login:456');
      assert.equal(staged.p_platform,'instagram');
      assert.equal(staged.p_candidates[0].provider_account_id,'17800000000000001');
      assert.notEqual(staged.p_candidates[0].access_token_ciphertext,'long-token');
      assert.deepEqual(staged.p_candidates[0].scopes,directScopes);
      return rpcError?new Response(JSON.stringify({message:rpcError}),{status:400}):response({id:accountId});
    }
    assert.fail('Unexpected request '+url.pathname);
  });
  return ()=>staged;
}
test('standalone login stages verified professional asset using separate permanent identity namespace',async t=>{
  const staged=standaloneStub(t);
  assert.equal(redirectResult(await standaloneRoundTrip()),'select_channel:'+accountId);
  assert.ok(staged());
});
test('standalone login cannot replace an existing Meta identity lock',async t=>{
  standaloneStub(t,{rpcError:'meta_account_locked'});
  assert.equal(redirectResult(await standaloneRoundTrip()),'meta_account_locked');
});
test('standalone login preserves database claim-conflict errors',async t=>{
  standaloneStub(t,{rpcError:'channel_already_claimed'});
  assert.equal(redirectResult(await standaloneRoundTrip()),'channel_already_claimed');
});
test('standalone login rejects mismatched app-scoped identity',async t=>{
  const staged=standaloneStub(t,{wrongIdentity:true});
  assert.equal(redirectResult(await standaloneRoundTrip()),'meta_identity_unverified');
  assert.equal(staged(),undefined);
});
test('standalone login rejects missing publishing permission',async t=>{
  const staged=standaloneStub(t,{missingScope:true});
  assert.equal(redirectResult(await standaloneRoundTrip()),'meta_permissions_missing');
  assert.equal(staged(),undefined);
});
test('standalone login rejects unrelated callback cookie before token exchange',async t=>{
  oauthStub(t,()=>assert.fail('Invalid state must not contact provider'));
  assert.equal(redirectResult(await standaloneRoundTrip({wrongCookie:true})),'instagram_state_error');
});

test('standalone publishing selects graph.instagram.com, never graph.facebook.com',async t=>{
  const secret=standaloneEnv.TOKEN_ENCRYPTION_KEY;
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode('long-token'));
  const cipher='v1.'+Buffer.from(iv).toString('base64url')+'.'+Buffer.from(data).toString('base64url');
  let graphCalled=false;
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/media_files'))return response([{id:accountId,filename:'test.mp4',mime_type:'video/mp4',size_bytes:100,status:'ready'}]);
    if(url.pathname.endsWith('/connected_accounts'))return response([{id:accountId,provider_account_id:'17800000000000001',platform:'instagram',status:'connected',identity_verified_at:new Date().toISOString(),scopes:directScopes}]);
    if(url.pathname.endsWith('/rpc/postflow_get_provider_credentials'))return response([{access_token_ciphertext:cipher}]);
    assert.equal(url.hostname,'graph.instagram.com');
    assert.match(url.pathname,/17800000000000001\/media$/);
    assert.equal(init.method,'POST');
    graphCalled=true;
    return new Response(JSON.stringify({error:{message:'test controlled failure'}}),{status:400});
  });
  const r=await worker.fetch(new Request('https://worker.example.invalid/api/instagram/reels/publish',{method:'POST',headers:{Authorization:'Bearer fake-token','Content-Type':'application/json'},body:JSON.stringify({media_id:accountId,connected_account_id:accountId,caption:'test'})}),{...standaloneEnv,MEDIA_BUCKET:{}});
  assert.equal(r.status,502);
  assert.ok(graphCalled);
});

const unifiedEnv={...oauthEnv,INSTAGRAM_UNIFIED_ENABLED:'true',META_INSTAGRAM_CONFIG_ID:'unified-config'};
async function unifiedRoundTrip({badCookie=false}={}){
  const start=await worker.fetch(req('/oauth/instagram-unified/start','POST'),unifiedEnv);
  assert.equal(start.status,200);
  const login=new URL((await start.json()).authorization_url);
  assert.equal(login.hostname,'www.facebook.com');
  assert.equal(login.searchParams.get('config_id'),'unified-config');
  assert.equal(login.searchParams.get('prompt'),'login');
  assert.equal(login.searchParams.get('display'),'popup');
  assert.equal(login.searchParams.get('override_default_response_type'),'true');
  assert.equal(login.searchParams.get('response_type'),'code');
  assert.equal(login.searchParams.has('scope'),false);
  const callback=new URL(login.searchParams.get('redirect_uri'));
  assert.equal(callback.pathname,'/oauth/instagram/callback');
  callback.searchParams.set('state',login.searchParams.get('state'));
  callback.searchParams.set('code','fake-code');
  return worker.fetch(new Request(callback,{headers:{Cookie:badCookie?'wrong':start.headers.get('set-cookie').split(';')[0]}}),unifiedEnv);
}
function unifiedStub(t,{invalidApp=false,missingScope=false,multiple=false,empty=false,rpcError=null,paged=false,missingBusiness=false}={}){
  let staged;
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/oauth/access_token')){
      assert.equal(url.searchParams.get('client_id'),'123');
      assert.equal(url.searchParams.get('redirect_uri'),'https://worker.example.invalid/oauth/instagram/callback');
      return response({access_token:'unified-test-token'});
    }
    if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,app_id:invalidApp?'999':'123',type:'SYSTEM_USER',scopes:missingScope?['instagram_basic']:['instagram_basic','instagram_content_publish']}});
    if(url.pathname.endsWith('/me')){
      assert.equal(url.searchParams.get('fields'),'client_business_id');
      assert.equal(init.headers.Authorization,'Bearer unified-test-token');
      return response(missingBusiness?{id:'888'}:{id:'888',client_business_id:'123456789012345'});
    }
    if(url.pathname.endsWith('/me/assigned_instagram_accounts')){
      assert.equal(init.headers.Authorization,'Bearer unified-test-token');
      return response({data:empty?[]:[{id:'17800000000000001',username:'ig_only'},...(multiple?[{id:'17800000000000002',username:'another'}]:[])],...(paged?{paging:{next:'https://graph.facebook.com/next'}}:{})});
    }
    if(/\/1780000000000000[12]\/content_publishing_limit$/.test(url.pathname))return response({data:[{quota_usage:0}]});
    if(url.pathname.endsWith('/rpc/apnaflow_stage_choices')){
      staged=JSON.parse(init.body);
      assert.equal(staged.p_login_id,'asset-selection');
      assert.equal(staged.p_meta_app_id,'instagram-unified:123');
      assert.equal(staged.p_candidates[0].provider_account_id,'17800000000000001');
      assert.ok(staged.p_candidates[0].scopes.includes('apnaflow:instagram_unified'));
      assert.notEqual(staged.p_candidates[0].access_token_ciphertext,'unified-test-token');
      return rpcError?new Response(JSON.stringify({message:rpcError}),{status:400}):response({id:accountId});
    }
    assert.fail('Unexpected request '+url.pathname);
  });
  return ()=>staged;
}
test('unified Instagram-only flow uses assigned assets with no Facebook Page discovery',async t=>{
  const staged=unifiedStub(t);
  assert.equal(redirectResult(await unifiedRoundTrip()),'select_channel:'+accountId);
  assert.ok(staged());
  const encrypted=staged().p_candidates[0].access_token_ciphertext;
  const [,iv,cipher]=encrypted.split('.');
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(unifiedEnv.TOKEN_ENCRYPTION_KEY)),'AES-GCM',false,['decrypt']);
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(iv,'base64url')},key,Buffer.from(cipher,'base64url'));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(clear)),{access_token:'unified-test-token',client_business_id:'123456789012345',config_id:'unified-config'});
});
test('unified Instagram stages multiple eligible accounts for explicit selection',async t=>{
  const staged=unifiedStub(t,{multiple:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'select_channel:'+accountId);
  assert.equal(staged().p_candidates.length,2);
});
test('unified Instagram rejects pagination without a safe cursor',async t=>{
  const staged=unifiedStub(t,{paged:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'meta_too_many_assets');
  assert.equal(staged(),undefined);
});
test('unified Instagram refuses tokens for another app',async t=>{
  const staged=unifiedStub(t,{invalidApp:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'meta_identity_unverified');
  assert.equal(staged(),undefined);
});
test('unified Instagram refuses missing publishing permissions',async t=>{
  const staged=unifiedStub(t,{missingScope:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'meta_permissions_missing');
  assert.equal(staged(),undefined);
});
test('unified Instagram preserves permanent identity lock and refuses mismatched owner',async t=>{
  unifiedStub(t,{rpcError:'meta_account_locked'});
  assert.equal(redirectResult(await unifiedRoundTrip()),'meta_account_locked');
});
test('unified Instagram rejects unrelated state cookie',async t=>{
  oauthStub(t,()=>assert.fail('Invalid state must not contact provider'));
  assert.equal(redirectResult(await unifiedRoundTrip({badCookie:true})),'instagram_state_error');
});
test('unified Instagram rejects absent assigned accounts',async t=>{
  const staged=unifiedStub(t,{empty:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'instagram_unified_no_assets');
  assert.equal(staged(),undefined);
});

test('a reserved channel cannot be replaced via the choice endpoint',async t=>{
 stub(t,()=>new Response(JSON.stringify({message:'channel_slot_locked'}),{status:400}));
 const result=await worker.fetch(new Request('https://worker.example.invalid/api/channel-choices/'+accountId,{method:'POST',headers:{Authorization:'Bearer fake-token','Content-Type':'application/json'},body:JSON.stringify({provider_account_id:'another-channel'})}),env);
 assert.equal(result.status,409); assert.equal((await result.json()).error,'channel_slot_locked');
});
test('a disconnected verified channel is retained as a reserved slot, not connected',async t=>{
 stub(t,url=>{
  if(url.includes('connected_accounts?')) {assert.match(url,/identity_verified_at\.not\.is\.null/);assert.match(url,/user_id=eq\./);return response([{id:accountId,platform:'youtube',status:'revoked',identity_verified_at:'2026-12-29T00:00:00Z'}]);}
  assert.match(url,/apnaflow_meta_binding_status$/);return response({bound:false});
 });
 const result=await worker.fetch(req('/api/accounts'),env);assert.equal(result.status,200);assert.equal((await result.json()).accounts[0].status,'revoked');
});

test('explicit Page-scoped Instagram publishing grant works with missing Page task metadata after quota verification',async t=>{
 const state=directGrantStub(t,{listedPage:true});
 const {result}=await oauthRoundTrip('instagram');
 assert.equal(redirectResult(result),'select_channel:'+accountId);
 assert.ok(state().staged); assert.deepEqual(state().queried,[]);
});

test('unified Instagram rejects missing business identity before staging credentials',async t=>{
  const staged=unifiedStub(t,{missingBusiness:true});
  assert.equal(redirectResult(await unifiedRoundTrip()),'instagram_unified_business_missing');
  assert.equal(staged(),undefined);
});
test('account capabilities distinguish Unified Login from standalone Instagram API',async t=>{
  oauthStub(t,url=>{
    if(url.pathname.endsWith('/connected_accounts')) return response([]);
    if(url.pathname.endsWith('/rpc/apnaflow_meta_binding_status')) return response({bound:false});
    assert.fail('Unexpected request');
  });
  const result=await worker.fetch(req('/api/accounts'),unifiedEnv);
  assert.deepEqual((await result.json()).instagram_authorization_methods,{unified:true,standalone:false,facebook_linked:true});
});
test('Facebook-linked provider-listed Page with missing tasks uses Instagram publishing preflight even when grants are global',async t=>{
  let staged;
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/oauth/access_token'))return response({access_token:'meta-token'});
    if(url.pathname.endsWith('/debug_token'))return response({data:{is_valid:true,type:'USER',app_id:'123',user_id:'meta-A',scopes:['pages_show_list','pages_read_engagement','instagram_basic','instagram_content_publish']}});
    if(url.pathname.endsWith('/me/accounts'))return response({data:[{id:'123456',instagram_business_account:{id:'17800000000000001',username:'creator'}}]});
    if(url.pathname.endsWith('/me'))return response({id:'meta-A'});
    if(url.pathname.endsWith('/17800000000000001/content_publishing_limit'))return response({data:[{quota_usage:0}]});
    if(url.pathname.endsWith('/rpc/apnaflow_stage_choices')){staged=JSON.parse(init.body);return response({id:accountId});}
    assert.fail('Unexpected request '+url.pathname);
  });
  assert.equal(redirectResult((await oauthRoundTrip('instagram')).result),'select_channel:'+accountId);
  assert.deepEqual(staged.p_candidates.map(a=>a.provider_account_id),['17800000000000001']);
});

for(const structured of [false,true]) test('unified publishing reads '+(structured?'encrypted business envelope':'legacy encrypted token')+' without changing Graph host',async t=>{
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(unifiedEnv.TOKEN_ENCRYPTION_KEY)),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const clear=structured?JSON.stringify({access_token:'unified-token',client_business_id:'123456',config_id:'unified-config'}):'unified-token';
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(clear));
  const cipher='v1.'+Buffer.from(iv).toString('base64url')+'.'+Buffer.from(encrypted).toString('base64url');
  let graphCalled=false;
  oauthStub(t,(url,init)=>{
    if(url.pathname.endsWith('/media_files'))return response([{id:accountId,filename:'test.mp4',mime_type:'video/mp4',size_bytes:100,status:'ready'}]);
    if(url.pathname.endsWith('/connected_accounts'))return response([{id:accountId,provider_account_id:'17800000000000001',platform:'instagram',status:'connected',identity_verified_at:new Date().toISOString(),scopes:['instagram_basic','instagram_content_publish','apnaflow:instagram_unified']}]);
    if(url.pathname.endsWith('/rpc/postflow_get_provider_credentials'))return response([{access_token_ciphertext:cipher}]);
    assert.equal(url.hostname,'graph.facebook.com');
    assert.match(url.pathname,/17800000000000001\/media$/);
    assert.equal(url.searchParams.get('access_token'),'unified-token');
    graphCalled=true;
    return new Response(JSON.stringify({error:{message:'test controlled failure'}}),{status:400});
  });
  const r=await worker.fetch(new Request('https://worker.example.invalid/api/instagram/reels/publish',{method:'POST',headers:{Authorization:'Bearer fake-token','Content-Type':'application/json'},body:JSON.stringify({media_id:accountId,connected_account_id:accountId,caption:'test'})}),{...unifiedEnv,MEDIA_BUCKET:{}});
  assert.equal(r.status,502);
  assert.ok(graphCalled);
});
