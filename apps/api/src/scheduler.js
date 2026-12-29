const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLATFORMS = ['instagram','facebook','youtube'];
const fields = 'id,request_id,media_id,connected_account_id,platform,scheduled_at,status,created_at,finished_at,result_url,error_message';
const clean = (value,max) => typeof value==='string' ? value.trim().slice(0,max) : '';
export function normalizeSchedule(input) {
  if (!UUID.test(input?.request_id) || !UUID.test(input?.media_id) || !Array.isArray(input?.destinations) || !input.destinations.length || input.destinations.length>3 || !Number.isFinite(Date.parse(input.scheduled_at)) || !/Z$/.test(input.scheduled_at)) throw Error('invalid_schedule');
  const seen=new Set();
  const destinations=input.destinations.map(d=>{
    const p=d?.platform,b=d?.payload;
    if (!PLATFORMS.includes(p) || seen.has(p) || !UUID.test(b?.connected_account_id)) throw Error('invalid_destinations');
    seen.add(p);
    const base={media_id:input.media_id,connected_account_id:b.connected_account_id};
    if(p==='youtube') {
      if(!clean(b.title,101)||clean(b.title,101).length>100||clean(b.description,5001).length>5000||!['public','private','unlisted'].includes(b.privacy_status)) throw Error('invalid_youtube_details');
      return {platform:p,payload:{...base,title:clean(b.title,100),description:clean(b.description,5000),tags:Array.isArray(b.tags)?b.tags.filter(t=>typeof t==='string').slice(0,30).map(t=>t.slice(0,100)):[],privacy_status:b.privacy_status,selfDeclaredMadeForKids:b.selfDeclaredMadeForKids===true,youtubeSyntheticMediaMode:['yes','no','ask'].includes(b.youtubeSyntheticMediaMode)?b.youtubeSyntheticMediaMode:'ask',paidProductPlacementDetails:{hasPaidProductPlacement:b.paidProductPlacementDetails?.hasPaidProductPlacement===true}}};
    }
    if(p==='instagram') {
      if(!clean(b.caption,2200)||b.reel_type==='trial') throw Error('invalid_instagram_details');
      return {platform:p,payload:{...base,caption:clean(b.caption,2200),share_to_feed:b.share_to_feed!==false,reel_type:'normal'}};
    }
    return {platform:p,payload:{...base,title:clean(b.title,255),caption:clean(b.caption,5000)}};
  });
  return {p_request_id:input.request_id,p_media_id:input.media_id,p_scheduled_at:new Date(input.scheduled_at).toISOString(),p_destinations:destinations};
}
const publicRow = row => ({...Object.fromEntries(fields.split(',').map(key=>[key,row[key]])),label:clean(row.payload?.title||row.payload?.caption,100)||'Video post'});
const makeJson=(value,status,cors)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'no-store',...cors}});
const messages={invalid_schedule:'Choose a valid date and time and connected channels.',invalid_schedule_time:'Choose a time at least two minutes ahead and within 30 days.',invalid_destinations:'Select valid, distinct destinations.',invalid_youtube_details:'Review the YouTube title, description and visibility.',invalid_instagram_details:'Scheduled Instagram posts require a caption and a standard Reel.',schedule_request_conflict:'This scheduling request already exists with different settings. Check history.',media_not_ready:'The video is no longer available.',channel_not_connected:'Reconnect each selected channel.',unsupported_video_format:'The selected video format is not supported.'};
export function createScheduler({getUser,headers,getEntitlement,publish}) {
  const db = (env,path,options={}) => fetch(env.SUPABASE_URL+'/rest/v1/'+path,{...options,headers:headers(env,options.headers)});
  const rpc=async(env,name,body)=>{
    const r=await db(env,'rpc/'+name,{method:'POST',body:JSON.stringify(body)});
    const data=await r.json().catch(()=>null);
    if(!r.ok) throw Error(messages[data?.message]?data.message:'schedule_unavailable');
    return data;
  };
  async function route(request,env,cors) {
    const user=await getUser(request,env);
    if(!user) return makeJson({error:'unauthorized'},401,cors);
    const url=new URL(request.url), method=request.method;
    try{
      if(method==='GET'&&url.pathname==='/api/scheduled-posts'){
        const r=await db(env,'apnaflow_scheduled_posts?select='+fields+',payload&user_id=eq.'+encodeURIComponent(user.id)+'&order=created_at.desc&limit=100');
        if(!r.ok) throw Error('schedule_unavailable');
        return makeJson({scheduled:(await r.json()).map(publicRow)},200,cors);
      }
      if(method==='POST'&&url.pathname==='/api/scheduled-posts'){
        const input=normalizeSchedule(await request.json());
        const rows=await rpc(env,'apnaflow_enqueue_schedule',{p_user_id:user.id,...input});
        return makeJson({scheduled:rows.map(publicRow)},201,cors);
      }
      const id=url.pathname.split('/').pop();
      if(method==='DELETE'&&UUID.test(id)){
        const r=await db(env,'apnaflow_scheduled_posts?id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id)+'&status=eq.scheduled',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'cancelled',finished_at:new Date().toISOString()})});
        if(!r.ok) throw Error('schedule_unavailable');
        const rows=await r.json();
        return rows.length?makeJson({scheduled:publicRow(rows[0])},200,cors):makeJson({error:'not_cancellable',message:'This post is no longer waiting to publish. Refresh history.'},409,cors);
      }
      return makeJson({error:'not_found'},404,cors);
    } catch(error){const code=error.message;return makeJson({error:messages[code]?code:'schedule_unavailable',message:messages[code]||'Scheduling is temporarily unavailable. Check history before retrying.'},messages[code]?400:503,cors);}
  }
  async function finish(env,row,status,extra={}){
    const r=await db(env,'apnaflow_scheduled_posts?id=eq.'+row.id+'&status=eq.dispatching',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status,finished_at:new Date().toISOString(),...extra})});
    if(!r.ok) throw Error('schedule_result_not_saved');
  }
  async function dispatch(env,row){
    try{
      if(env.SUBSCRIPTION_GATE_ENABLED==='true' && !(await getEntitlement(env,row.user_id)).has_access) return await finish(env,row,'failed',{error_message:'Subscription is not active.'});
      const handler=publish[row.platform];
      if(!handler) return await finish(env,row,'failed',{error_message:'Platform unavailable.'});
      // The trusted user is supplied directly, never through an HTTP header or user payload.
      const request=new Request((env.PUBLIC_API_URL||'https://postflow-api.bhavya-studio.workers.dev')+'/internal/scheduled-publish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(row.payload)});
      const response=await handler(request,env,{}, {id:row.user_id,scheduledProviderId:row.provider_account_id});
      const result=await response.json().catch(()=>null);
      if(response.ok && result?.ok===true && result.status==='published') return await finish(env,row,'published',{result_url:typeof result.url==='string'?result.url:null});
      const definite=response.status>=400&&response.status<500;
      await finish(env,row,definite?'failed':'attention',{error_message:definite?(result?.message||'Publishing was rejected. Review the channel and content.'):'Publishing was not confirmed. Check the destination and history before scheduling again.'});
    } catch {await finish(env,row,'attention',{error_message:'Publishing outcome unknown. Check the destination before retrying.'});}
  }
  async function run(env){
    const rows=await rpc(env,'apnaflow_claim_schedule',{});
    const results=await Promise.allSettled(rows.map(row=>dispatch(env,row)));
    if(results.some(r=>r.status==='rejected')) throw Error('schedule_dispatch_result_not_saved');
  }
  return {route,run};
}
