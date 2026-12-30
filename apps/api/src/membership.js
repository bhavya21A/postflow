import { createScheduler } from './scheduler.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(value => value.trim()).filter(Boolean);
  const headers = {
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type, Idempotency-Key, X-File-Name, X-File-Size',
    'access-control-max-age': '86400',
    'access-control-allow-credentials': 'true',
    'vary': 'Origin',
  };
  if (origin && allowed.includes(origin)) headers['access-control-allow-origin'] = origin;
  return headers;
}

const YOUTUBE_SCOPES = [
  'openid', 'profile', 'email',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
];

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function signState(payload, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const body = base64url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = base64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))));
  return body + '.' + signature;
}

async function verifyState(value, secret) {
  if (!value || !secret || !value.includes('.')) return null;
  const [body, signature] = value.split('.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('HMAC', key, fromBase64url(signature), new TextEncoder().encode(body));
  if (!valid) return null;
  const payload = JSON.parse(new TextDecoder().decode(fromBase64url(body)));
  if (!payload.userId || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

async function encryptToken(value, secret) {
  const material = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(value));
  return 'v1.' + base64url(iv) + '.' + base64url(new Uint8Array(ciphertext));
}

async function getUser(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  if (!authorization.startsWith('Bearer ')) return null;
  const response = await fetch(env.SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: authorization },
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}

function supabaseHeaders(env, extra = {}) {
  return { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json', ...extra };
}


const SHARED_STORAGE_LIMIT = 100 * 1024 * 1024 * 1024;
const MEDIA_RETENTION_DAYS = 30;

async function accessRpc(env, name, parameters) {
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: supabaseHeaders(env), body: JSON.stringify(parameters),
  });
  const value = await response.json().catch(() => null);
  if (!response.ok) {
    const permitted = ['channel_already_claimed', 'channel_slot_locked', 'channel_has_pending_jobs', 'channel_not_found', 'choice_expired', 'invalid_choice', 'storage_limit_reached', 'media_not_found', 'media_not_expired', 'media_not_ready', 'media_has_pending_jobs', 'invalid_media_size', 'identity_verification_required', 'meta_account_locked', 'meta_account_already_claimed', 'youtube_google_account_mismatch','youtube_refresh_required'];
    throw new Error(permitted.includes(value?.message) ? value.message : 'access_rules_unavailable');
  }
  return value;
}

async function getEntitlement(env, userId) {
  const gateEnabled = env.SUBSCRIPTION_GATE_ENABLED === 'true';
  const entitlement = await accessRpc(env, 'apnaflow_entitlement', { p_user_id: userId, p_start_trial: gateEnabled });
  return { ...entitlement, gate_enabled: gateEnabled, has_access: !gateEnabled || entitlement?.has_access === true };
}

async function apiEntitlement(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  try { return json(await getEntitlement(env, user.id), 200, cors); }
  catch { return json({ error: 'access_rules_unavailable' }, 503, cors); }
}

async function apiChannelOptions(request, env, cors, choiceId) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  try {
    if (request.method === 'GET') {
      const data = await accessRpc(env, 'apnaflow_get_choices', { p_user_id: user.id, p_choice_id: choiceId });
      return data ? json(data, 200, cors) : json({ error: 'choice_expired' }, 404, cors);
    }
    const body = await request.json().catch(() => null);
    if (!body?.provider_account_id) return json({ error: 'invalid_choice' }, 400, cors);
    return json(await accessRpc(env, 'apnaflow_choose_channel', { p_user_id: user.id, p_choice_id: choiceId, p_provider_account_id: String(body.provider_account_id) }), 200, cors);
  } catch (error) { return json({ error: error.message }, error.message === 'access_rules_unavailable' ? 503 : 409, cors); }
}

async function apiDisconnectChannel(request, env, cors, accountId) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  try { return json(await accessRpc(env, 'apnaflow_disconnect_channel', { p_user_id: user.id, p_account_id: accountId }), 200, cors); }
  catch (error) { return json({ error: error.message }, error.message === 'access_rules_unavailable' ? 503 : error.message === 'channel_not_found' ? 404 : 409, cors); }
}

async function completeChannelAuthorization(env, userId, platform, candidates, redirect, identity) {
  if (env.SUBSCRIPTION_GATE_ENABLED === 'true' && !(await getEntitlement(env, userId)).has_access) return redirect('subscription_required');
  if (!candidates.length) return redirect(platform === 'facebook' ? 'facebook_no_publishable_pages' : platform + '_no_accounts');
  try {
    if (!identity?.loginId) return redirect('identity_verification_required');
    const login = {p_login_id:identity.loginId,p_meta_app_id:identity.metaAppId || null,p_login_name:identity.loginName || null};
    if (platform !== 'youtube' || candidates.length > 1) {
      const choice = await accessRpc(env, 'apnaflow_stage_choices', { p_user_id: userId, p_platform: platform, p_candidates: candidates, ...login });
      return redirect('select_channel:' + choice.id);
    }
    const c = candidates[0];
    await accessRpc(env, 'apnaflow_connect_channel', {
      p_user_id: userId, p_platform: platform, p_provider_account_id: c.provider_account_id,
      p_username: c.username, p_display_name: c.display_name, p_scopes: c.scopes,
      p_token_expires_at: c.token_expires_at, p_access_token_ciphertext: c.access_token_ciphertext,
      p_refresh_token_ciphertext: c.refresh_token_ciphertext, ...login,
    });
    return redirect(platform + '_connected');
  } catch (error) { return redirect(error.message); }
}

async function apiMediaLibrary(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  if (!env.MEDIA_BUCKET) return json({ error: 'storage_not_configured' }, 503, cors);
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id,filename,mime_type,size_bytes,status,created_at&id=not.is.null&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.ready&order=created_at.desc', { headers: supabaseHeaders(env) });
  if (!response.ok) return json({ error: 'media_library_unavailable' }, 502, cors);
  const media = await response.json();
  let usage;
  try { usage = await getR2BucketUsage(env.MEDIA_BUCKET); }
  catch (error) {
    console.error('R2 usage scan failed:', String(error?.message || error));
    return json({ error: 'storage_usage_unavailable', media }, 502, cors);
  }
  return json({
    media: media.map(item => ({ ...item, expires_at: new Date(Date.parse(item.created_at) + MEDIA_RETENTION_DAYS * 86400000).toISOString() })),
    retention_enabled: env.MEDIA_RETENTION_ENABLED === 'true',
    storage: { used_bytes: usage.bytes, object_count: usage.objects, limit_bytes: SHARED_STORAGE_LIMIT },
  }, 200, cors);
}

async function deleteStoredMedia(env, mediaId, userId = null, expiredOnly = false) {
  const claim = await accessRpc(env, 'apnaflow_claim_media_delete', {
    p_user_id: userId, p_media_id: mediaId, p_expired_only: expiredOnly,
  });
  if (claim.already_deleted) return { ok: true, already_deleted: true };
  await env.MEDIA_BUCKET.delete(claim.object_key);
  const saved = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?id=eq.' + encodeURIComponent(claim.id) + '&user_id=eq.' + encodeURIComponent(claim.user_id) + '&status=eq.deleting', {
    method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify({ status: 'deleted' }),
  });
  if (!saved.ok) throw new Error('media_record_update_failed');
  return { ok: true, deleted_id: claim.id };
}

async function apiDeleteMedia(request, env, cors, mediaId) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  if (!env.MEDIA_BUCKET) return json({ error: 'storage_not_configured' }, 503, cors);
  try { return json(await deleteStoredMedia(env, mediaId, user.id), 200, cors); }
  catch (error) {
    if (error.message === 'media_has_pending_jobs') return json({error: error.message, message:'This video is still being published. Wait until the publishing job completes, then delete it.'}, 409, cors);
    if (error.message === 'media_not_found') return json({error: error.message}, 404, cors);
    return json({error:'media_delete_failed',message:'Could not finish removing this video. Please retry or contact support.'}, 502, cors);
  }
}

async function cleanupExpiredMedia(env) {
  if (env.MEDIA_RETENTION_ENABLED !== 'true' || !env.MEDIA_BUCKET) return;
  const cutoff = new Date(Date.now() - MEDIA_RETENTION_DAYS * 86400000).toISOString();
  const query = new URLSearchParams({ select:'id', or:'(and(status.eq.ready,created_at.lte.' + cutoff + '),status.eq.deleting)', order:'created_at.asc',limit:'100' });
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?' + query, {headers:supabaseHeaders(env)});
  if (!response.ok) throw new Error('retention_query_failed');
  for (const item of await response.json()) {
    try { await deleteStoredMedia(env, item.id, null, true); }
    catch (error) { console.warn('Retention cleanup deferred:', item.id, error.message); }
  }
}

async function apiListDrafts(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/composer_drafts?select=id,media_id,content,selected_platforms,platform_status,status,created_at,updated_at&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.draft&order=updated_at.desc', { headers: supabaseHeaders(env) });
  if (!response.ok) return json({ error: 'drafts_unavailable' }, 502, cors);
  return json({ drafts: await response.json() }, 200, cors);
}

async function apiSaveDraft(request, env, cors, draftId = null) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  let input;
  try { input = await request.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
  const mediaId = input?.media_id ? String(input.media_id) : null;
  const content = input?.content && typeof input.content === 'object' && !Array.isArray(input.content) ? input.content : {};
  const selectedPlatforms = Array.isArray(input?.selected_platforms)
    ? [...new Set(input.selected_platforms.map(value => String(value).toLowerCase()).filter(value => ['instagram', 'youtube', 'facebook'].includes(value)))]
    : [];
  if (JSON.stringify(content).length > 100000) return json({ error: 'draft_too_large' }, 413, cors);
  if (mediaId) {
    const mediaResponse = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id&id=eq.' + encodeURIComponent(mediaId) + '&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.ready', { headers: supabaseHeaders(env) });
    if (!mediaResponse.ok) return json({ error: 'media_lookup_failed' }, 502, cors);
    if (!(await mediaResponse.json()).length) return json({ error: 'media_not_found' }, 404, cors);
  }
  const now = new Date().toISOString();
  const values = { media_id: mediaId, content, selected_platforms: selectedPlatforms, updated_at: now };
  let response;
  if (draftId) {
    response = await fetch(env.SUPABASE_URL + '/rest/v1/composer_drafts?id=eq.' + encodeURIComponent(draftId) + '&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.draft', {
      method: 'PATCH',
      headers: supabaseHeaders(env, { Prefer: 'return=representation' }),
      body: JSON.stringify(values),
    });
  } else {
    response = await fetch(env.SUPABASE_URL + '/rest/v1/composer_drafts', {
      method: 'POST',
      headers: supabaseHeaders(env, { Prefer: 'return=representation' }),
      body: JSON.stringify({ ...values, user_id: user.id }),
    });
  }
  if (!response.ok) return json({ error: 'draft_save_failed' }, 502, cors);
  const rows = await response.json();
  if (!rows.length) return json({ error: 'draft_not_found_or_already_published' }, 404, cors);
  return json({ draft: rows[0] }, draftId ? 200 : 201, cors);
}

async function apiDeleteDraft(request, env, cors, draftId) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/composer_drafts?id=eq.' + encodeURIComponent(draftId) + '&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.draft', {
    method: 'DELETE',
    headers: supabaseHeaders(env, { Prefer: 'return=representation' }),
  });
  if (!response.ok) return json({ error: 'draft_delete_failed' }, 502, cors);
  const rows = await response.json();
  if (!rows.length) return json({ error: 'draft_not_found_or_already_published' }, 404, cors);
  return json({ ok: true, deleted_id: draftId }, 200, cors);
}

async function recordDraftPlatformResult(env, userId, draftId, platform, resultStatus) {
  if (!draftId) return;
  try {
    const base = env.SUPABASE_URL + '/rest/v1/composer_drafts?id=eq.' + encodeURIComponent(draftId) + '&user_id=eq.' + encodeURIComponent(userId) + '&status=eq.draft';
    const lookup = await fetch(base + '&select=id,selected_platforms,platform_status', { headers: supabaseHeaders(env) });
    if (!lookup.ok) throw new Error('draft_status_lookup_failed');
    const draft = (await lookup.json())[0];
    if (!draft) return;
    const platformStatus = { ...(draft.platform_status || {}), [platform]: resultStatus };
    const targets = Array.isArray(draft.selected_platforms) && draft.selected_platforms.length
      ? draft.selected_platforms
      : [platform];
    const allPublished = targets.every(target => platformStatus[target] === 'published');
    const response = await fetch(base, {
      method: 'PATCH',
      headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        platform_status: platformStatus,
        status: allPublished ? 'published' : 'draft',
        ...(allPublished ? { published_at: new Date().toISOString() } : {}),
        updated_at: new Date().toISOString(),
      }),
    });
    if (!response.ok) throw new Error('draft_status_update_failed');
  } catch (error) {
    console.error('Server-side draft status update failed:', String(error?.message || error));
  }
}

async function apiPublishingHistory(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const postsResponse = await fetch(env.SUPABASE_URL + '/rest/v1/posts?select=id,media_id,status,published_at,created_at&user_id=eq.' + encodeURIComponent(user.id) + '&order=created_at.desc&limit=100', { headers: supabaseHeaders(env) });
  if (!postsResponse.ok) return json({ error: 'history_unavailable' }, 502, cors);
  const posts = await postsResponse.json();
  if (!posts.length) return json({ history: [] }, 200, cors);
  const ids = posts.map(post => post.id).join(',');
  const [platformResponse, batchResponse, jobsResponse, mediaResponse] = await Promise.all([
    fetch(env.SUPABASE_URL + '/rest/v1/platform_posts?select=id,post_id,platform,title,caption,tags,created_at&post_id=in.(' + ids + ')', { headers: supabaseHeaders(env) }),
    fetch(env.SUPABASE_URL + '/rest/v1/publishing_batches?select=id,post_id,status,created_at,completed_at&user_id=eq.' + encodeURIComponent(user.id) + '&post_id=in.(' + ids + ')', { headers: supabaseHeaders(env) }),
    fetch(env.SUPABASE_URL + '/rest/v1/publishing_jobs?select=id,post_id,batch_id,platform_post_id,status,provider_post_id,provider_post_url,error_code,error_message,created_at&user_id=eq.' + encodeURIComponent(user.id) + '&post_id=in.(' + ids + ')', { headers: supabaseHeaders(env) }),
    fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id,filename,size_bytes,status&id=in.(' + posts.map(post => post.media_id).filter(Boolean).join(',') + ')&user_id=eq.' + encodeURIComponent(user.id), { headers: supabaseHeaders(env) }),
  ]);
  if (![platformResponse, batchResponse, jobsResponse, mediaResponse].every(response => response.ok)) return json({ error: 'history_details_unavailable' }, 502, cors);
  const [platformPosts, batches, jobs, media] = await Promise.all([platformResponse.json(), batchResponse.json(), jobsResponse.json(), mediaResponse.json()]);
  return json({ history: posts.map(post => ({
    ...post,
    media: media.find(item => item.id === post.media_id) || null,
    platforms: platformPosts.filter(item => item.post_id === post.id).map(item => ({
      ...item,
      job: jobs.find(job => job.platform_post_id === item.id) || null,
    })),
    batches: batches.filter(batch => batch.post_id === post.id),
  })) }, 200, cors);
}

async function apiAccounts(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?select=id,platform,provider_account_id,username,display_name,status,scopes,token_expires_at,created_at,identity_verified_at&user_id=eq.' + encodeURIComponent(user.id) + '&or=(status.neq.revoked,identity_verified_at.not.is.null)&order=created_at.desc', {
    headers: supabaseHeaders(env),
  });
  if (!response.ok) return json({ error: 'accounts_unavailable' }, 502, cors);
  try {
    const accounts=(await response.json()).map(account=>({...account,status:account.status==='revoked'?'revoked':account.identity_verified_at && !(account.platform==='instagram' && Array.isArray(account.scopes) && (account.scopes.includes('instagram_business_content_publish') || account.scopes.includes('apnaflow:instagram_unified')) && account.token_expires_at && Date.parse(account.token_expires_at)<=Date.now())?account.status:'expired'}));
    const meta_binding=await accessRpc(env,'apnaflow_meta_binding_status',{p_user_id:user.id});
    return json({accounts,meta_binding,
      // The legacy field is kept only for clients already deployed. New clients
      // must distinguish Unified Login from the older Instagram Login API.
      ...(unifiedInstagramEnabled(env)?{instagram_standalone_available:true}:{}),
      instagram_authorization_methods:{unified:unifiedInstagramEnabled(env),standalone:directInstagramEnabled(env),facebook_linked:Boolean(env.META_APP_ID && env.META_APP_SECRET && env.OAUTH_STATE_SECRET && env.TOKEN_ENCRYPTION_KEY)}
    },200,cors);
  } catch {return json({error:'accounts_unavailable'},503,cors);}
}


async function decryptToken(value, secret) {
  if (!value || !secret) throw new Error('credential_unavailable');
  const [version, ivPart, dataPart] = value.split('.');
  if (version !== 'v1' || !ivPart || !dataPart) throw new Error('credential_format_invalid');
  const material = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['decrypt']);
  const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64url(ivPart) }, key, fromBase64url(dataPart));
  return new TextDecoder().decode(clear);
}

async function getStoredCredentials(accountId, env) {
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/postflow_get_provider_credentials', {
    method: 'POST',
    headers: supabaseHeaders(env),
    body: JSON.stringify({ p_connected_account_id: accountId }),
  });
  if (!response.ok) throw new Error('credentials_unavailable');
  const rows = await response.json();
  if (!rows?.[0]) throw new Error('credentials_missing');
  return rows[0];
}

async function saveCredentials(accountId, accessToken, refreshToken, env) {
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/postflow_store_provider_credentials', {
    method: 'POST',
    headers: supabaseHeaders(env),
    body: JSON.stringify({
      p_connected_account_id: accountId,
      p_access_token_ciphertext: await encryptToken(accessToken, env.TOKEN_ENCRYPTION_KEY),
      p_refresh_token_ciphertext: refreshToken ? await encryptToken(refreshToken, env.TOKEN_ENCRYPTION_KEY) : null,
      p_encryption_key_version: 'v1',
    }),
  });
  if (!response.ok) throw new Error('credentials_update_failed');
}

async function refreshYouTubeAccessToken(refreshToken, env) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const error = new Error('youtube_reauthorization_required');
    error.status = 401;
    throw error;
  }
  return data;
}



async function generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, reason) {
  if (!voiceDescription || !env.AI) return null;
  try {
    const prompt = [
      'You are PostCircuit, a social video content strategist. The creator provided a spoken description of a video. You cannot see or hear the actual video, so do not claim that you analysed its visuals or audio.',
      'Creator notes: ' + voiceDescription,
      audience ? 'Target audience: ' + audience : 'Infer a sensible audience from the creator notes.',
      'Writing tone: ' + tone + '. Write naturally and specifically. Avoid generic AI phrases and keyword stuffing.',
      'Choose hashtags using a practical mix of niche-specific terms, audience language, relevant broader discovery terms and currently familiar category conventions. Prioritise relevance over popularity, avoid spammy or unrelated tags, and never claim a hashtag is live-trending or verified without live trend data.',
      'Return valid JSON only with this exact shape:',
      '{"video_summary":"...","youtube":{"title":"...","description":"...","tags":["..."],"hashtags":["..."]},"instagram":{"caption":"...","hashtags":["..."]},"facebook":{"caption":"...","hashtags":["..."]}}',
      'YouTube title must be under 100 characters. Write a useful searchable YouTube description, an Instagram Reel caption with a strong hook, and a distinct Facebook caption with context and an optional natural call to action. Return 5-10 relevant hashtags per platform.',
    ].join('\n');
    const output = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: 'Return only valid JSON. Do not use markdown fences.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1800,
      temperature: 0.7,
    });
    const raw = output?.response || output?.result?.response || '';
    let content;
    try { content = JSON.parse(raw); } catch {
      const cleaned = String(raw).replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
      try { content = JSON.parse(cleaned); } catch { return null; }
    }
    return json({ ok: true, provider: 'cloudflare-workers-ai', fallback: true, fallback_reason: reason, content }, 200, cors);
  } catch (error) {
    console.error('Workers AI fallback failed:', String(error?.message || error));
    return null;
  }
}

async function apiGenerateContent(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  let input;
  try { input = await request.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
  const mediaId = String(input?.media_id || '').trim();
  const voiceDescription = String(input?.voice_description || '').trim().slice(0, 12000);
  const audience = String(input?.audience || '').trim().slice(0, 300);
  const tone = String(input?.tone || 'natural').trim().slice(0, 80);
  if (!mediaId && !voiceDescription) return json({ error: 'content_required', message: 'Choose a video or add a spoken description first.' }, 400, cors);

  let media = null;
  let mediaObject = null;
  if (mediaId) {
    if (!env.MEDIA_BUCKET) return json({ error: 'storage_not_configured' }, 503, cors);
    const mediaResponse = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id,object_key,filename,mime_type,size_bytes,status&id=eq.' + encodeURIComponent(mediaId) + '&user_id=eq.' + encodeURIComponent(user.id), { headers: supabaseHeaders(env) });
    if (!mediaResponse.ok) return json({ error: 'media_lookup_failed' }, 502, cors);
    media = (await mediaResponse.json())[0];
    if (!media || media.status !== 'ready') return json({ error: 'media_not_ready' }, 404, cors);
    if (!String(media.mime_type || '').toLowerCase().startsWith('video/')) return json({ error: 'invalid_video_type' }, 415, cors);
    if (Number(media.size_bytes) > 100 * 1024 * 1024) {
      const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'The selected video is over the initial 100 MB Gemini analysis limit.');
      if (fallback) return fallback;
      return json({ error: 'video_too_large', message: 'This first version supports video analysis up to 100 MB. Turn off video analysis and add a spoken description to use the text-only fallback.' }, 413, cors);
    }
    mediaObject = await env.MEDIA_BUCKET.get(media.object_key);
    if (!mediaObject) return json({ error: 'media_object_missing' }, 404, cors);
  }
  if (!env.GEMINI_API_KEY) {
    const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'Gemini API key is not configured.');
    if (fallback) return fallback;
    return json({ error: 'gemini_not_configured', message: 'Add the Gemini API key to Cloudflare. If you want to use the text-only fallback, add a spoken description first.' }, 503, cors);
  }

  try {
    const parts = [];
    let geminiFileName = '';
    if (media && mediaObject) {
      const mimeType = media.mime_type || 'video/mp4';
      const start = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
        method: 'POST',
        headers: {
          'x-goog-api-key': env.GEMINI_API_KEY,
          'X-Goog-Upload-Protocol': 'resumable',
          'X-Goog-Upload-Command': 'start',
          'X-Goog-Upload-Header-Content-Length': String(media.size_bytes),
          'X-Goog-Upload-Header-Content-Type': mimeType,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ file: { display_name: String(media.filename || 'postcircuit-video').slice(0, 120) } }),
      });
      if (!start.ok) {
        const detail = await start.text();
        console.error('Gemini file upload setup failed:', start.status, detail.slice(0, 500));
        const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'Gemini video upload was unavailable.');
        if (fallback) return fallback;
        return json({ error: 'gemini_upload_failed', message: 'Gemini could not prepare the video upload. Check the API key and free-tier quota, or add spoken notes for the text-only fallback.' }, 502, cors);
      }
      const uploadUrl = start.headers.get('x-goog-upload-url');
      if (!uploadUrl) return json({ error: 'gemini_upload_url_missing' }, 502, cors);
      const uploaded = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Length': String(media.size_bytes),
          'X-Goog-Upload-Offset': '0',
          'X-Goog-Upload-Command': 'upload, finalize',
        },
        body: mediaObject.body,
      });
      const fileResult = await uploaded.json().catch(() => ({}));
      if (!uploaded.ok || !fileResult.file?.uri) {
        console.error('Gemini video upload failed:', uploaded.status, JSON.stringify(fileResult).slice(0, 500));
        const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'Gemini video upload was unavailable.');
        if (fallback) return fallback;
        return json({ error: 'gemini_upload_failed', message: 'Gemini could not receive this video. Try again or add spoken notes for the text-only fallback.' }, 502, cors);
      }
      geminiFileName = fileResult.file.name || '';
      let fileState = fileResult.file.state || 'PROCESSING';
      for (let attempt = 0; fileState === 'PROCESSING' && attempt < 15; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const statusResponse = await fetch('https://generativelanguage.googleapis.com/v1beta/' + geminiFileName, {
          headers: { 'x-goog-api-key': env.GEMINI_API_KEY },
        });
        const statusData = await statusResponse.json().catch(() => ({}));
        fileState = statusData.state || fileState;
      }
      if (fileState !== 'ACTIVE') {
        if (geminiFileName) await fetch('https://generativelanguage.googleapis.com/v1beta/' + geminiFileName, { method: 'DELETE', headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }).catch(() => {});
        const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'Gemini could not finish processing the video.');
        if (fallback) return fallback;
        return json({ error: 'gemini_video_processing_failed', message: 'Gemini could not finish processing this video. Try again or add spoken notes for the text-only fallback.' }, 502, cors);
      }
      parts.push({ file_data: { mime_type: mimeType, file_uri: fileResult.file.uri } });
    }

    const prompt = [
      'You are PostCircuit, a social video content strategist.',
      'Analyse the supplied video itself, including visible action, spoken words, audio, mood, subject and likely audience. Do not invent facts that are not supported by the video or user notes.',
      voiceDescription ? 'Creator notes from speech-to-text: ' + voiceDescription : '',
      audience ? 'Intended audience: ' + audience : 'Infer a sensible audience from the content.',
      'Writing tone: ' + tone + '. Write naturally, clearly and specifically. Avoid generic AI phrases and keyword stuffing.',
      'Choose hashtags using a practical mix of niche-specific terms, audience language, relevant broader discovery terms and current category conventions. Prioritise relevance over popularity, avoid spammy or unrelated tags, and never claim a hashtag is live-trending or verified without live trend data.',
      'Return valid JSON only with this exact shape:',
      '{"video_summary":"...","youtube":{"title":"...","description":"...","tags":["..."],"hashtags":["..."]},"instagram":{"caption":"...","hashtags":["..."]},"facebook":{"caption":"...","hashtags":["..."]}}',
      'YouTube title must be under 100 characters. YouTube description should be useful and searchable, with a clear opening. Tags should be short search phrases. Instagram should have a strong opening hook and a native Reel caption. Facebook should sound native to Facebook, provide context and an optional natural call to action. Make the three platforms meaningfully different. Hashtags must be relevant, not fabricated trend claims. Return 5-10 hashtags per platform.',
    ].filter(Boolean).join('\n');
    parts.push({ text: prompt });
    const generated = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
      }),
    });
    const result = await generated.json().catch(() => ({}));
    if (geminiFileName) await fetch('https://generativelanguage.googleapis.com/v1beta/' + geminiFileName, { method: 'DELETE', headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }).catch(() => {});
    if (!generated.ok) {
      console.error('Gemini generation failed:', generated.status, JSON.stringify(result).slice(0, 800));
      const quota = generated.status === 429;
      const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, quota ? 'Gemini free-tier limit reached.' : 'Gemini generation was unavailable.');
      if (fallback) return fallback;
      return json({ error: quota ? 'gemini_quota_exceeded' : 'gemini_generation_failed', message: quota ? 'Gemini free-tier limit reached. Add a spoken description to use the Cloudflare text-only fallback, or try again after the Gemini limit resets.' : 'Gemini could not generate the post content. Please try again.' }, quota ? 429 : 502, cors);
    }
    const textOutput = result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
    if (!textOutput) return json({ error: 'gemini_empty_response' }, 502, cors);
    let content;
    try { content = JSON.parse(textOutput); } catch {
      const cleaned = textOutput.replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
      try { content = JSON.parse(cleaned); } catch { return json({ error: 'gemini_invalid_response', message: 'Gemini returned an unreadable response. Please regenerate.' }, 502, cors); }
    }
    return json({ ok: true, provider: 'gemini-3.5-flash-lite', content }, 200, cors);
  } catch (error) {
    console.error('Gemini generation request failed:', String(error?.message || error));
    const fallback = await generateWithWorkersAiFallback(env, voiceDescription, audience, tone, cors, 'Gemini could not complete the request.');
    if (fallback) return fallback;
    return json({ error: 'gemini_request_failed', message: 'Could not reach Gemini. Check your connection and try again.' }, 502, cors);
  }
}

async function getR2BucketUsage(bucket) {
  let bytes = 0;
  let objects = 0;
  let cursor;
  do {
    const page = await bucket.list({ limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const object of page.objects || []) { bytes += Number(object.size || 0); objects += 1; }
    cursor = page.truncated ? page.cursor : null;
  } while (cursor);
  return { bytes, objects };
}

async function apiUploadMedia(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  if (!env.MEDIA_BUCKET) return json({ error: 'storage_not_configured' }, 503, cors);
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('video/')) return json({ error: 'video_content_type_required' }, 415, cors);
  const declaredSize = Number(request.headers.get('X-File-Size') || request.headers.get('Content-Length') || 0);
  if (!Number.isSafeInteger(declaredSize) || declaredSize <= 0) return json({ error: 'invalid_content_length' }, 400, cors);
  const actualContentLength = request.headers.get('Content-Length');
  if (actualContentLength && Number(actualContentLength) !== declaredSize) return json({error:'media_upload_size_mismatch'},400,cors);
  const filename = decodeURIComponent(request.headers.get('X-File-Name') || 'video-upload').slice(0, 240);
  const storageLimit = SHARED_STORAGE_LIMIT;
  let currentUsage;
  try { currentUsage = await getR2BucketUsage(env.MEDIA_BUCKET); }
  catch { return json({ error: 'storage_usage_unavailable', message: 'PostCircuit could not verify available R2 storage. Please try again.' }, 503, cors); }
  if (currentUsage.bytes + declaredSize > storageLimit) {
    return json({ error: 'storage_limit_reached', message: 'The shared 100 GB ApnaFlow storage limit has been reached. Delete older videos from Media Library to free space, then try again.' }, 413, cors);
  }
  const id = crypto.randomUUID();
  const objectKey = 'users/' + user.id + '/' + id;
  try {
    await accessRpc(env, 'apnaflow_reserve_media', {
      p_user_id: user.id, p_id: id, p_object_key: objectKey, p_filename: filename,
      p_mime_type: contentType, p_size: declaredSize, p_observed_bytes: currentUsage.bytes,
    });
  } catch (error) {
    return json({error: error.message, message: error.message === 'storage_limit_reached' ? 'The shared storage pool is full. Delete older videos and try again.' : 'Could not reserve shared storage.'}, error.message === 'storage_limit_reached' ? 413 : 503, cors);
  }
  const mediaUrl = env.SUPABASE_URL + '/rest/v1/media_files?id=eq.' + id + '&user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.pending';
  const release = async () => {
    // Preserve the reservation if R2 deletion is uncertain. Never undercount.
    await env.MEDIA_BUCKET.delete(objectKey);
    const result = await fetch(mediaUrl, { method:'PATCH', headers:supabaseHeaders(env), body:JSON.stringify({status:'deleted'}) });
    if (!result.ok) throw new Error('reservation_release_failed');
  };
  try {
    await env.MEDIA_BUCKET.put(objectKey, request.body, { httpMetadata: { contentType }, customMetadata: { userId: user.id, filename } });
    const stored = await env.MEDIA_BUCKET.head(objectKey);
    if (!stored || stored.size !== declaredSize) {
      await release();
      return json({ error: 'media_upload_size_mismatch' }, 400, cors);
    }
    const saved = await fetch(mediaUrl, { method:'PATCH', headers:supabaseHeaders(env,{Prefer:'return=representation'}), body:JSON.stringify({status:'ready'}) });
    if (!saved.ok) throw new Error('media_record_failed');
    const rows = await saved.json();
    if (!rows?.[0]) throw new Error('media_record_failed');
    return json({media:rows[0]},201,cors);
  } catch (error) {
    // If the final record update is ambiguous, preserve object and reservation
    // for reconciliation instead of deleting a possibly committed upload.
    console.error('Reserved upload needs reconciliation:', id, error.message);
    return json({error:'media_upload_failed',message:'The upload could not be confirmed. Please contact support if the reserved space does not clear.'},502,cors);
  }

}


function metaGraphBase(env) {
  return 'https://graph.facebook.com/' + (env.META_GRAPH_API_VERSION || 'v27.0');
}

async function metaRequest(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) {
    const error = new Error(data.error?.message || 'meta_api_request_failed');
    error.metaCode = data.error?.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

async function createPublishRecords({ env, user, media, account, platform, title, caption, tags, draftId = null }) {
  const postId = crypto.randomUUID();
  const batchId = crypto.randomUUID();
  const platformPostId = crypto.randomUUID();
  const jobId = crypto.randomUUID();
  const insert = async (table, row) => {
    const response = await fetch(env.SUPABASE_URL + '/rest/v1/' + table, {
      method: 'POST',
      headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
      body: JSON.stringify(row),
    });
    if (!response.ok) throw new Error('publish_record_create_failed:' + table);
  };
  await insert('posts', { id: postId, user_id: user.id, media_id: media.id, status: 'publishing' });
  await insert('platform_posts', { id: platformPostId, post_id: postId, platform, title: title || null, caption, tags: tags || [] });
  await insert('publishing_batches', { id: batchId, user_id: user.id, post_id: postId, status: 'processing', idempotency_key: crypto.randomUUID() });
  await insert('publishing_jobs', { id: jobId, batch_id: batchId, user_id: user.id, platform_post_id: platformPostId, post_id: postId, connected_account_id: account.id, status: 'uploading' });
  return { env, postId, batchId, jobId, draftId, userId: user.id };
}

async function finishMetaPublish(context, providerId, providerUrl, platform) {
  const { env, postId, batchId, jobId, draftId, userId } = context;
  const patch = async (table, id, body) => {
    const response = await fetch(env.SUPABASE_URL + '/rest/v1/' + table + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('publish_record_update_failed:' + table);
  };
  await Promise.all([
    patch('publishing_jobs', jobId, { status: 'published', provider_post_id: providerId, provider_post_url: providerUrl || null, error_code: null, error_message: null }),
    patch('publishing_batches', batchId, { status: 'completed', completed_at: new Date().toISOString() }),
    patch('posts', postId, { status: 'published', published_at: new Date().toISOString() }),
  ]);
  await recordDraftPlatformResult(env, userId, draftId, platform, 'published');
  return { ok: true, platform, post_id: providerId, url: providerUrl || null, status: 'published' };
}

async function failMetaPublish(context, platform, error) {
  if (!context) return;
  const { env, postId, batchId, jobId, draftId, userId } = context;
  const message = String(error?.message || platform + '_publishing_failed').slice(0, 500);
  await Promise.all([
    fetch(env.SUPABASE_URL + '/rest/v1/publishing_jobs?id=eq.' + encodeURIComponent(jobId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
      body: JSON.stringify({ status: 'failed', error_code: platform + '_publish_failed', error_message: message }),
    }).catch(() => {}),
    fetch(env.SUPABASE_URL + '/rest/v1/posts?id=eq.' + encodeURIComponent(postId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify({ status: 'failed' }),
    }).catch(() => {}),
    fetch(env.SUPABASE_URL + '/rest/v1/publishing_batches?id=eq.' + encodeURIComponent(batchId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify({ status: 'failed', completed_at: new Date().toISOString() }),
    }).catch(() => {}),
  ]);
  await recordDraftPlatformResult(env, userId, draftId, platform, 'failed');
}

async function getOwnedPublishInputs(request, env, input, platform, trustedUser = null) {
  const user = trustedUser || await getUser(request, env);
  if (!user) return { response: json({ error: 'unauthorized' }, 401) };
  const mediaId = String(input?.media_id || '');
  const accountId = String(input?.connected_account_id || '');
  if (!mediaId || !accountId) return { response: json({ error: 'invalid_publish_details' }, 400) };
  const [mediaResponse, accountResponse] = await Promise.all([
    fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id,object_key,filename,mime_type,size_bytes,status&id=eq.' + encodeURIComponent(mediaId) + '&user_id=eq.' + encodeURIComponent(user.id), { headers: supabaseHeaders(env) }),
    fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?select=id,platform,provider_account_id,display_name,status,scopes,token_expires_at,identity_verified_at&id=eq.' + encodeURIComponent(accountId) + '&user_id=eq.' + encodeURIComponent(user.id) + '&platform=eq.' + encodeURIComponent(platform), { headers: supabaseHeaders(env) }),
  ]);
  if (!mediaResponse.ok || !accountResponse.ok) return { response: json({ error: 'publish_preflight_failed' }, 502) };
  const media = (await mediaResponse.json())[0];
  const account = (await accountResponse.json())[0];
  if (!media || media.status !== 'ready') return { response: json({ error: 'media_not_ready' }, 404) };
  if (!account || account.status !== 'connected' || !account.identity_verified_at || (trustedUser && account.provider_account_id !== trustedUser.scheduledProviderId)) return { response: json({ error: platform + '_account_not_connected' }, 404) };
  if (!env.MEDIA_BUCKET) return { response: json({ error: 'storage_not_configured' }, 503) };
  return { user, media, account };
}

async function signedMediaUrl(mediaId, size, env, request) {
  const expires = Math.floor(Date.now() / 1000) + 1800;
  const payload = mediaId + '.' + expires;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.OAUTH_STATE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = base64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))));
  const url = new URL('/media/public/' + encodeURIComponent(mediaId), request.url);
  url.searchParams.set('expires', String(expires));
  url.searchParams.set('size', String(size));
  url.searchParams.set('sig', signature);
  return url.toString();
}

async function publicMediaDelivery(request, env, mediaId) {
  if (!env.OAUTH_STATE_SECRET || !env.MEDIA_BUCKET || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return new Response('Unavailable', { status: 503 });
  const url = new URL(request.url);
  const expires = Number(url.searchParams.get('expires'));
  const size = Number(url.searchParams.get('size'));
  const signature = url.searchParams.get('sig') || '';
  if (!Number.isSafeInteger(expires) || expires < Math.floor(Date.now() / 1000) || expires > Math.floor(Date.now() / 1000) + 1900 || !Number.isSafeInteger(size) || size <= 0) return new Response('Expired', { status: 403 });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.OAUTH_STATE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('HMAC', key, fromBase64url(signature), new TextEncoder().encode(mediaId + '.' + expires));
  if (!valid) return new Response('Forbidden', { status: 403 });
  const lookup = await fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=object_key,mime_type,size_bytes,status&id=eq.' + encodeURIComponent(mediaId), { headers: supabaseHeaders(env) });
  if (!lookup.ok) return new Response('Unavailable', { status: 502 });
  const media = (await lookup.json())[0];
  if (!media || media.status !== 'ready' || Number(media.size_bytes) !== size) return new Response('Not found', { status: 404 });
  const object = await env.MEDIA_BUCKET.get(media.object_key);
  if (!object) return new Response('Not found', { status: 404 });
  return new Response(request.method === 'HEAD' ? null : object.body, {
    status: 200,
    headers: {
      'content-type': media.mime_type || 'application/octet-stream',
      'content-length': String(media.size_bytes),
      'cache-control': 'private, max-age=300',
      'accept-ranges': 'none',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function apiPublishInstagramReel(request, env, cors, trustedUser = null) {
  if (!env.TOKEN_ENCRYPTION_KEY || !env.OAUTH_STATE_SECRET || !env.META_APP_ID || !env.META_APP_SECRET) return json({ error: 'instagram_publishing_not_configured' }, 503, cors);
  let input;
  try { input = await request.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
  const owned = await getOwnedPublishInputs(request, env, input, 'instagram', trustedUser);
  if (owned.response) return json(await owned.response.json(), owned.response.status, cors);
  const { user, media, account } = owned;
  if (Array.isArray(account.scopes) && (account.scopes.includes('instagram_business_content_publish') || account.scopes.includes('apnaflow:instagram_unified')) && account.token_expires_at && Date.parse(account.token_expires_at)<=Date.now()) return json({error:'instagram_reauthorization_required',message:'Reconnect your Instagram account and try again.'},401,cors);
  if (!/^video\/(mp4|quicktime)$/i.test(media.mime_type || '') || Number(media.size_bytes) > 1024 * 1024 * 1024) return json({ error: 'instagram_video_format_not_supported', message: 'Instagram Reels requires an MP4 or MOV video no larger than 1 GB.' }, 415, cors);
  const caption = String(input.caption || '').trim().slice(0, 2200);
  if (!caption) return json({ error: 'caption_required' }, 400, cors);
  let context;
  try {
    const credentials = await getStoredCredentials(account.id, env);
    const clear = await decryptToken(credentials.access_token_ciphertext, env.TOKEN_ENCRYPTION_KEY);
    // Unified credentials carry verified business/config metadata encrypted
    // beside the token. Existing token-only rows remain readable.
    const accessToken = account.scopes?.includes('apnaflow:instagram_unified') && clear.startsWith('{')
      ? JSON.parse(clear).access_token : clear;
    if(typeof accessToken !== 'string' || !accessToken) throw new Error('credential_unavailable');
    const videoUrl = await signedMediaUrl(media.id, media.size_bytes, env, request);
    const standalone = Array.isArray(account.scopes) && directInstagramScopes.every(scope=>account.scopes.includes(scope));
    const base = standalone ? instagramGraphBase(env) : metaGraphBase(env);
    const createUrl = new URL(base + '/' + encodeURIComponent(account.provider_account_id) + '/media');
    const isTrialReel = input.reel_type === 'trial';
    if((standalone || account.scopes?.includes('apnaflow:instagram_unified')) && isTrialReel) return json({error:'instagram_trial_not_supported',message:'Trial Reels are not available through standalone Instagram login yet. Choose a standard Reel.'},400,cors);
    const containerParams = {
      media_type: 'REELS',
      video_url: videoUrl,
      caption,
      access_token: accessToken,
      ...(isTrialReel
        ? { trial_params: JSON.stringify({ graduation_strategy: 'MANUAL' }) }
        : { share_to_feed: input.share_to_feed === false ? 'false' : 'true' }),
    };
    createUrl.search = new URLSearchParams(containerParams).toString();
    const container = await metaRequest(createUrl.toString(), { method: 'POST' });
    if (!container.id) throw new Error('instagram_container_create_failed');
    let ready = false;
    let lastStatus = '';
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const statusUrl = new URL(base + '/' + encodeURIComponent(container.id));
      statusUrl.search = new URLSearchParams({ fields: 'status_code,status', access_token: accessToken }).toString();
      const status = await metaRequest(statusUrl.toString());
      lastStatus = status.status || status.status_code || '';
      if (status.status_code === 'FINISHED') { ready = true; break; }
      if (status.status_code === 'ERROR' || status.status_code === 'EXPIRED') throw new Error('instagram_video_processing_failed');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    if (!ready) throw new Error('instagram_video_processing_timeout:' + lastStatus);
    context = await createPublishRecords({ env, user, media, account, platform: 'instagram', title: media.filename, caption, tags: Array.isArray(input.hashtags) ? input.hashtags : [], draftId: input.draft_id || null });
    const publishUrl = new URL(base + '/' + encodeURIComponent(account.provider_account_id) + '/media_publish');
    publishUrl.search = new URLSearchParams({ creation_id: container.id, access_token: accessToken }).toString();
    const published = await metaRequest(publishUrl.toString(), { method: 'POST' });
    if (!published.id) throw new Error('instagram_publish_response_missing_id');
    const permalinkUrl = new URL(base + '/' + encodeURIComponent(published.id));
    permalinkUrl.search = new URLSearchParams({ fields: 'permalink', access_token: accessToken }).toString();
    const details = await metaRequest(permalinkUrl.toString()).catch(() => ({}));
    const result = await finishMetaPublish(context, published.id, details.permalink || null, 'instagram');
    return json(result, 200, cors);
  } catch (error) {
    console.error('Instagram Reel publishing failed:', String(error?.message || error), error?.metaCode || '');
    await failMetaPublish(context, 'instagram', error);
    const authError = error?.metaCode === 190;
    return json({ error: authError ? 'instagram_reauthorization_required' : 'instagram_publish_failed', message: authError ? 'Reconnect your Instagram account and try again.' : 'Instagram could not publish this Reel. Check the account permissions and video format, then try again.' }, authError ? 401 : 502, cors);
  }
}

async function apiPublishFacebookPageReel(request, env, cors, trustedUser = null) {
  if (!env.TOKEN_ENCRYPTION_KEY || !env.OAUTH_STATE_SECRET) return json({ error: 'facebook_publishing_not_configured' }, 503, cors);
  let input;
  try { input = await request.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
  const owned = await getOwnedPublishInputs(request, env, input, 'facebook', trustedUser);
  if (owned.response) return json(await owned.response.json(), owned.response.status, cors);
  const { user, media, account } = owned;
  const caption = String(input.caption || '').trim().slice(0, 5000);
  const title = String(input.title || media.filename || 'Video').trim().slice(0, 255);
  if (!/^video\/(mp4|quicktime)$/i.test(media.mime_type || '')) {
    return json({ error: 'facebook_reel_format_not_supported', message: 'Facebook Page Reels publishing currently requires an MP4 or MOV video.' }, 415, cors);
  }

  let context;
  try {
    const credentials = await getStoredCredentials(account.id, env);
    const pageToken = await decryptToken(credentials.access_token_ciphertext, env.TOKEN_ENCRYPTION_KEY);
    const pageId = encodeURIComponent(account.provider_account_id);
    const videoUrl = await signedMediaUrl(media.id, media.size_bytes, env, request);
    const graphBase = metaGraphBase(env);
    const version = env.META_GRAPH_API_VERSION || 'v27.0';

    context = await createPublishRecords({ env, user, media, account, platform: 'facebook', title, caption, tags: Array.isArray(input.hashtags) ? input.hashtags : [] });

    // Phase 1: create a Reel upload session for this Facebook Page.
    const startUrl = new URL(graphBase + '/' + pageId + '/video_reels');
    startUrl.search = new URLSearchParams({ upload_phase: 'START', access_token: pageToken }).toString();
    const started = await metaRequest(startUrl.toString(), { method: 'POST' });
    if (!started.video_id) throw new Error('facebook_reel_upload_session_missing_video_id');

    // Phase 2: Meta fetches the private media object through its short-lived signed URL.
    const uploadUrl = 'https://rupload.facebook.com/video-upload/' + encodeURIComponent(version) + '/' + encodeURIComponent(started.video_id);
    const uploaded = await metaRequest(uploadUrl, {
      method: 'POST',
      headers: { Authorization: 'OAuth ' + pageToken, file_url: videoUrl },
    });
    if (uploaded.success === false) throw new Error(uploaded.message || 'facebook_reel_upload_failed');

    // Phase 3: finish the upload and publish the Reel.
    const finishUrl = new URL(graphBase + '/' + pageId + '/video_reels');
    finishUrl.search = new URLSearchParams({
      upload_phase: 'FINISH',
      video_id: String(started.video_id),
      video_state: 'PUBLISHED',
      description: caption,
      title,
      access_token: pageToken,
    }).toString();
    const published = await metaRequest(finishUrl.toString(), { method: 'POST' });
    if (published.success === false) throw new Error(published.message || 'facebook_reel_publish_failed');

    const providerId = String(published.post_id || published.video_id || started.video_id);
    const detailsUrl = new URL(graphBase + '/' + encodeURIComponent(started.video_id));
    detailsUrl.search = new URLSearchParams({ fields: 'permalink_url', access_token: pageToken }).toString();
    const details = await metaRequest(detailsUrl.toString()).catch(() => ({}));
    return json(await finishMetaPublish(context, providerId, details.permalink_url || null, 'facebook'), 200, cors);
  } catch (error) {
    console.error('Facebook Page Reel publishing failed:', String(error?.message || error), error?.metaCode || '');
    await failMetaPublish(context, 'facebook', error);
    const authError = error?.metaCode === 190;
    return json({
      error: authError ? 'facebook_reauthorization_required' : 'facebook_reel_publish_failed',
      message: authError ? 'Reconnect your Facebook Page and try again.' : 'Facebook could not publish this Reel. Check the Page permissions, Reel format and video requirements, then try again.',
    }, authError ? 401 : 502, cors);
  }
}

function googleIdentity(user) {
  const identities = (user?.identities || []).filter(i => i.provider === 'google');
  if (identities.length !== 1) return null;
  const i = identities[0];
  const sub = i.provider_id || i.identity_data?.sub;
  if (!sub || (i.identity_data?.sub && String(i.identity_data.sub) !== String(sub))) return null;
  if (![true,'true'].includes(i.identity_data?.email_verified)) return null;
  return String(sub);
}

// Instagram Login is a distinct provider flow. Never infer the Facebook
// identity from its username, email, or app-scoped Instagram ID.
const directInstagramScopes = ['instagram_business_basic','instagram_business_content_publish'];
const directInstagramEnabled = env => env.INSTAGRAM_STANDALONE_ENABLED==='true' && Boolean(env.INSTAGRAM_APP_ID && env.INSTAGRAM_APP_SECRET && env.OAUTH_STATE_SECRET && env.TOKEN_ENCRYPTION_KEY);
const instagramGraphBase = env => 'https://graph.instagram.com/' + (env.META_GRAPH_API_VERSION || 'v27.0');
const numericProviderId = value => typeof value==='string' ? /^\d+$/.test(value) : Number.isSafeInteger(value) && value>0;
const instagramResult = value => Array.isArray(value?.data) && value.data.length===1 ? value.data[0] : value;

async function startStandaloneInstagramOAuth(request,env,cors) {
  if(!directInstagramEnabled(env)) return json({error:'instagram_standalone_unavailable'},503,cors);
  const user=await getUser(request,env);
  if(!user) return json({error:'unauthorized'},401,cors);
  if(!googleIdentity(user)) return json({error:'identity_verification_required'},403,cors);
  const state=await signState({userId:user.id,nonce:base64url(crypto.getRandomValues(new Uint8Array(24))),exp:Math.floor(Date.now()/1000)+600,provider:'instagram_standalone'},env.OAUTH_STATE_SECRET);
  const login=new URL('https://www.instagram.com/oauth/authorize');
  login.search=new URLSearchParams({client_id:env.INSTAGRAM_APP_ID,redirect_uri:new URL('/oauth/instagram-standalone/callback',request.url).toString(),response_type:'code',scope:directInstagramScopes.join(','),enable_fb_login:'false',force_reauth:'true',state}).toString();
  return json({authorization_url:login.toString()},200,{...cors,'Set-Cookie':'pf_ig_direct_state='+state+'; HttpOnly; Secure; SameSite=None; Path=/oauth/instagram-standalone/callback; Max-Age=600'});
}

async function standaloneInstagramCallback(request,env) {
  const url=new URL(request.url);
  const state=url.searchParams.get('state');
  const cookieState=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('pf_ig_direct_state='))?.slice('pf_ig_direct_state='.length);
  const redirect=result=>new Response(null,{status:302,headers:{Location:(env.APP_URL||'https://apnaflow.creovis.co')+'/?page=accounts&connection='+encodeURIComponent(result),'Set-Cookie':'pf_ig_direct_state=; HttpOnly; Secure; SameSite=None; Path=/oauth/instagram-standalone/callback; Max-Age=0','Cache-Control':'no-store'}});
  try {
    if(!directInstagramEnabled(env)) return redirect('instagram_standalone_unavailable');
    if(!state || state!==cookieState || url.pathname!=='/oauth/instagram-standalone/callback') return redirect('instagram_state_error');
    const payload=await verifyState(state,env.OAUTH_STATE_SECRET);
    if(!payload || payload.provider!=='instagram_standalone') return redirect('instagram_state_error');
    if(url.searchParams.has('error')) return redirect('instagram_denied');
    const code=url.searchParams.get('code');
    if(!code) return redirect('instagram_state_error');
    const initial=instagramResult(await metaRequest('https://api.instagram.com/oauth/access_token',{method:'POST',body:new URLSearchParams({client_id:env.INSTAGRAM_APP_ID,client_secret:env.INSTAGRAM_APP_SECRET,grant_type:'authorization_code',redirect_uri:new URL('/oauth/instagram-standalone/callback',url).toString(),code})}));
    const permissions=Array.isArray(initial.permissions)?initial.permissions:typeof initial.permissions==='string'?initial.permissions.split(/[\s,]+/):[];
    if(!initial.access_token || !numericProviderId(initial.user_id)) return redirect('meta_identity_unverified');
    if(!directInstagramScopes.every(scope=>permissions.includes(scope))) return redirect('meta_permissions_missing');
    const exchange=new URL('https://graph.instagram.com/access_token');
    exchange.search=new URLSearchParams({grant_type:'ig_exchange_token',client_secret:env.INSTAGRAM_APP_SECRET,access_token:initial.access_token}).toString();
    const long=await metaRequest(exchange.toString());
    if(!long.access_token || !Number.isFinite(Number(long.expires_in)) || Number(long.expires_in)<=0) return redirect('instagram_standalone_error');
    const profileUrl=new URL(instagramGraphBase(env)+'/me');
    profileUrl.searchParams.set('fields','id,user_id,username,name,account_type');
    const profile=instagramResult(await metaRequest(profileUrl.toString(),{headers:{Authorization:'Bearer '+long.access_token}}));
    // Meta documents id as app-scoped and user_id as the professional asset
    // ID. Claim the asset, never a username or the app-scoped login identifier.
    if(!numericProviderId(profile.id) || !numericProviderId(profile.user_id) || String(profile.id)!==String(initial.user_id) || !profile.username || !['BUSINESS','MEDIA_CREATOR','CREATOR'].includes(String(profile.account_type).toUpperCase())) return redirect('meta_identity_unverified');
    const assetId=String(profile.user_id);
    const candidate={provider_account_id:assetId,username:profile.username,display_name:profile.name||profile.username,scopes:directInstagramScopes,token_expires_at:new Date(Date.now()+Number(long.expires_in)*1000).toISOString(),access_token_ciphertext:await encryptToken(long.access_token,env.TOKEN_ENCRYPTION_KEY),refresh_token_ciphertext:null};
    // Bind the Instagram asset independently of the optional Facebook login.
    // A different Instagram asset cannot replace this lock without reviewed support.
    return completeChannelAuthorization(env,payload.userId,'instagram',[candidate],redirect,{loginId:assetId,metaAppId:'instagram-login:'+env.INSTAGRAM_APP_ID,loginName:'Instagram @'+profile.username});
  } catch {console.error('Standalone Instagram authorization failed');return redirect('instagram_standalone_error');}
}

// Unified Login is the supported Instagram OR Facebook onboarding for this Meta app.
// Its business integration token authorizes assets, not a human Facebook ID.
const unifiedInstagramScopes = ['instagram_basic','instagram_content_publish'];
const unifiedInstagramMarker = 'apnaflow:instagram_unified';
const unifiedInstagramEnabled = env => env.INSTAGRAM_UNIFIED_ENABLED==='true' && Boolean(env.META_INSTAGRAM_CONFIG_ID && env.META_APP_ID && env.META_APP_SECRET && env.OAUTH_STATE_SECRET && env.TOKEN_ENCRYPTION_KEY);

async function startUnifiedInstagramOAuth(request,env,cors) {
  if(!unifiedInstagramEnabled(env)) return json({error:'instagram_unified_unavailable'},503,cors);
  const user=await getUser(request,env);
  if(!user) return json({error:'unauthorized'},401,cors);
  if(!googleIdentity(user)) return json({error:'identity_verification_required'},403,cors);
  const state=await signState({userId:user.id,nonce:base64url(crypto.getRandomValues(new Uint8Array(24))),exp:Math.floor(Date.now()/1000)+600,provider:'instagram_unified'},env.OAUTH_STATE_SECRET);
  const login=new URL('https://www.facebook.com/dialog/oauth');
  login.search=new URLSearchParams({client_id:env.META_APP_ID,config_id:env.META_INSTAGRAM_CONFIG_ID,redirect_uri:new URL('/oauth/instagram/callback',request.url).toString(),response_type:'code',display:'popup',override_default_response_type:'true',prompt:'login',state}).toString();
  return json({authorization_url:login.toString()},200,{...cors,'Set-Cookie':'pf_ig_unified_state='+state+'; HttpOnly; Secure; SameSite=None; Path=/oauth/instagram/callback; Max-Age=600'});
}

async function unifiedInstagramCallback(request,env) {
  const url=new URL(request.url);
  const state=url.searchParams.get('state');
  const cookieState=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('pf_ig_unified_state='))?.slice('pf_ig_unified_state='.length);
  const redirect=result=>new Response(null,{status:302,headers:{Location:(env.APP_URL||'https://apnaflow.creovis.co')+'/?page=accounts&connection='+encodeURIComponent(result),'Set-Cookie':'pf_ig_unified_state=; HttpOnly; Secure; SameSite=None; Path=/oauth/instagram/callback; Max-Age=0','Cache-Control':'no-store'}});
  try {
    if(!unifiedInstagramEnabled(env)) return redirect('instagram_unified_unavailable');
    if(!state || state!==cookieState || url.pathname!=='/oauth/instagram/callback') return redirect('instagram_state_error');
    const payload=await verifyState(state,env.OAUTH_STATE_SECRET);
    if(!payload || payload.provider!=='instagram_unified') return redirect('instagram_state_error');
    if(url.searchParams.has('error')) {
      // Provider errors can appear before the callback; when Meta does return
      // an error, never present it as a successful connection or erase a slot.
      return redirect(url.searchParams.get('error')==='access_denied'?'instagram_denied':'instagram_unified_provider_error');
    }
    const code=url.searchParams.get('code');
    if(!code) return redirect('instagram_state_error');
    const tokenUrl=new URL(metaGraphBase(env)+'/oauth/access_token');
    tokenUrl.search=new URLSearchParams({client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET,redirect_uri:new URL('/oauth/instagram/callback',request.url).toString(),code}).toString();
    const initial=await metaRequest(tokenUrl.toString());
    if(!initial.access_token) return redirect('meta_identity_unverified');
    const token=initial.access_token;
    const debugUrl=new URL(metaGraphBase(env)+'/debug_token');
    debugUrl.search=new URLSearchParams({input_token:token,access_token:env.META_APP_ID+'|'+env.META_APP_SECRET}).toString();
    const checked=(await metaRequest(debugUrl.toString())).data;
    if(!checked?.is_valid || String(checked.app_id)!==String(env.META_APP_ID) || !['SYSTEM_USER','USER'].includes(checked.type)) return redirect('meta_identity_unverified');
    if(!Array.isArray(checked.scopes) || !unifiedInstagramScopes.every(scope=>checked.scopes.includes(scope))) return redirect('meta_permissions_missing');
    // Discover only assets explicitly granted to the integration. Never follow
    // a provider-supplied URL with the bearer token; reconstruct cursor requests.
    const assetsUrl=new URL(metaGraphBase(env)+'/me/assigned_instagram_accounts');
    assetsUrl.search=new URLSearchParams({fields:'id,username',limit:'50'}).toString();
    const headers={Authorization:'Bearer '+token};
    const businessUrl=new URL(metaGraphBase(env)+'/me');
    businessUrl.searchParams.set('fields','client_business_id');
    const business=await metaRequest(businessUrl.toString(),{headers});
    if(!numericProviderId(business.client_business_id)) return redirect('instagram_unified_business_missing');
    const assigned=new Map(), seenCursors=new Set();
    for(let page=0;page<10;page++) {
      const assets=await metaRequest(assetsUrl.toString(),{headers});
      if(!Array.isArray(assets.data)) return redirect('meta_identity_unverified');
      for(const ig of assets.data) if(numericProviderId(ig.id) && ig.username) assigned.set(String(ig.id),ig);
      if(assigned.size>100) return redirect('meta_too_many_assets');
      if(!assets.paging?.next) break;
      const after=assets.paging?.cursors?.after;
      if(!after || seenCursors.has(after) || page===9) return redirect('meta_too_many_assets');
      seenCursors.add(after);
      assetsUrl.searchParams.set('after',after);
    }
    if(!assigned.size) return redirect('instagram_unified_no_assets');
    const granular=Array.isArray(checked.granular_scopes)?checked.granular_scopes:[];
    const expires=[checked.expires_at,checked.data_access_expires_at].map(Number).filter(value=>Number.isFinite(value)&&value>0);
    const expiresAt=expires.length?Math.min(...expires):null;
    if(expiresAt!==null && expiresAt*1000<=Date.now()) return redirect('instagram_unified_provider_error');
    const ciphertext=await encryptToken(JSON.stringify({access_token:token,client_business_id:String(business.client_business_id),config_id:String(env.META_INSTAGRAM_CONFIG_ID)}),env.TOKEN_ENCRYPTION_KEY);
    const candidates=[];
    for(const [id,ig] of assigned) {
      if(unifiedInstagramScopes.some(scope=>granular.some(g=>g.scope===scope && Array.isArray(g.target_ids)) && !granular.some(g=>g.scope===scope && Array.isArray(g.target_ids) && g.target_ids.some(target=>numericProviderId(target) && String(target)===id)))) continue;
      const quotaUrl=new URL(metaGraphBase(env)+'/'+encodeURIComponent(id)+'/content_publishing_limit');
      quotaUrl.searchParams.set('fields','quota_usage,config');
      const quota=await metaRequest(quotaUrl.toString(),{headers}).catch(()=>null);
      if(!Array.isArray(quota?.data) || !quota.data.some(row=>Number.isFinite(row.quota_usage))) continue;
      candidates.push({provider_account_id:id,username:ig.username,display_name:ig.username,scopes:[...unifiedInstagramScopes,unifiedInstagramMarker],token_expires_at:expiresAt?new Date(expiresAt*1000).toISOString():null,access_token_ciphertext:ciphertext,refresh_token_ciphertext:null});
    }
    if(!candidates.length) return redirect('meta_permissions_missing');
    // The database resolves the asset identity atomically after the user's choice.
    return completeChannelAuthorization(env,payload.userId,'instagram',candidates,redirect,{loginId:'asset-selection',metaAppId:'instagram-unified:'+env.META_APP_ID,loginName:null});
  } catch (error) {
    console.warn('Unified Instagram authorization failed',{providerCode:typeof error?.metaCode==='number'?error.metaCode:null,httpStatus:typeof error?.status==='number'?error.status:null});
    return redirect('instagram_unified_provider_error');
  }
}

const metaScopes = platform => platform==='instagram'
  ? ['pages_show_list','pages_read_engagement','instagram_basic','instagram_content_publish']
  : ['pages_show_list','pages_read_engagement','pages_manage_posts'];

// Separate consent prompts use the SAME Meta app and verified app-scoped
// personal identity. Neither prompt uses a system-user configuration.
async function startMetaOAuth(request, env, cors, platform) {
  if (!env.META_APP_ID || !env.META_APP_SECRET || !env.OAUTH_STATE_SECRET || !env.TOKEN_ENCRYPTION_KEY)
    return json({ error: 'meta_user_login_not_configured' }, 503, cors);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  if (!googleIdentity(user)) return json({ error:'identity_verification_required' },403,cors);
  const state = await signState({ userId:user.id, nonce:base64url(crypto.getRandomValues(new Uint8Array(24))), exp:Math.floor(Date.now()/1000)+600, provider:'meta', platform },env.OAUTH_STATE_SECRET);
  const login = new URL('https://www.facebook.com/' + (env.META_GRAPH_API_VERSION || 'v27.0') + '/dialog/oauth');
  login.search = new URLSearchParams({
    client_id:env.META_APP_ID, redirect_uri:new URL('/oauth/meta/callback',request.url).toString(),
    response_type:'code', scope:[...metaScopes(platform),'business_management'].join(','), auth_type:'rerequest', state,
  }).toString();
  return json({authorization_url:login.toString()},200,{...cors,'Set-Cookie':'pf_meta_state='+state+'; HttpOnly; Secure; SameSite=None; Path=/oauth/meta/callback; Max-Age=600'});
}
async function startFacebookOAuth(request,env,cors) { return startMetaOAuth(request,env,cors,'facebook'); }
async function startInstagramOAuth(request,env,cors) { return startMetaOAuth(request,env,cors,'instagram'); }

async function metaCallback(request,env) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const cookieState = (request.headers.get('Cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith('pf_meta_state='))?.slice('pf_meta_state='.length);
  const appUrl=env.APP_URL || 'https://apnaflow.creovis.co';
  const redirect = result=>new Response(null,{status:302,headers:{Location:appUrl+'/?page=accounts&connection='+encodeURIComponent(result),'Set-Cookie':'pf_meta_state=; HttpOnly; Secure; SameSite=None; Path=/oauth/meta/callback; Max-Age=0','Cache-Control':'no-store'}});
  try {
    if(!state || state!==cookieState || url.pathname!=='/oauth/meta/callback') return redirect('meta_state_error');
    const payload=await verifyState(state,env.OAUTH_STATE_SECRET);
    if(!payload || payload.provider!=='meta' || !['instagram','facebook'].includes(payload.platform)) return redirect('meta_state_error');
    const platform=payload.platform;
    if(url.searchParams.has('error')) return redirect(platform+'_denied');
    if(!env.META_APP_ID || !env.META_APP_SECRET || !env.TOKEN_ENCRYPTION_KEY) return redirect('meta_user_login_not_configured');
    const code=url.searchParams.get('code');
    if(!code) return redirect('meta_state_error');
    const tokenUrl=new URL(metaGraphBase(env)+'/oauth/access_token');
    tokenUrl.search=new URLSearchParams({client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET,redirect_uri:new URL('/oauth/meta/callback',request.url).toString(),code}).toString();
    const initial=await metaRequest(tokenUrl.toString());
    if(!initial.access_token) return redirect('meta_identity_unverified');
    const longUrl=new URL(metaGraphBase(env)+'/oauth/access_token');
    longUrl.search=new URLSearchParams({grant_type:'fb_exchange_token',client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET,fb_exchange_token:initial.access_token}).toString();
    const long=await metaRequest(longUrl.toString()).catch(()=>null);
    const token=long?.access_token || initial.access_token;
    // Do not accept a Page or system-user token as proof of the human login.
    const debugUrl=new URL(metaGraphBase(env)+'/debug_token');
    debugUrl.search=new URLSearchParams({input_token:token,access_token:env.META_APP_ID+'|'+env.META_APP_SECRET}).toString();
    const checked=(await metaRequest(debugUrl.toString())).data;
    if(!checked?.is_valid || checked.type!=='USER' || String(checked.app_id)!==String(env.META_APP_ID) || !checked.user_id)
      return redirect('meta_identity_unverified');
    const meUrl=new URL(metaGraphBase(env)+'/me');
    meUrl.searchParams.set('fields','id,name');
    const me=await metaRequest(meUrl.toString(),{headers:{Authorization:'Bearer '+token}});
    if(!me.id || String(me.id)!==String(checked.user_id)) return redirect('meta_identity_unverified');
    const scopes=Array.isArray(checked.scopes) ? checked.scopes : [];
    // Business-owned Pages require business_management for /me/accounts. It is
    // requested for discovery, but is optional for Pages not owned by a portfolio.
    const required=metaScopes(platform);
    const hasBusinessManagement=scopes.includes('business_management');
    if(!required.every(scope=>scopes.includes(scope))) return redirect('meta_permissions_missing');
    const pages=[];
    let after;
    // Only follow provider cursors against our fixed Meta endpoint.
    do {
      const pagesUrl=new URL(metaGraphBase(env)+'/me/accounts');
      pagesUrl.search=new URLSearchParams({fields:'id,name,access_token,tasks'+(platform==='instagram'?',instagram_business_account{id,username,name}':''),limit:'100',...(after?{after}:{})}).toString();
      const pageData=await metaRequest(pagesUrl.toString(),{headers:{Authorization:'Bearer '+token}});
      pages.push(...(Array.isArray(pageData.data)?pageData.data:[]));
      const next=pageData.paging?.next && pageData.paging?.cursors?.after;
      if(!next || next===after) break;
      after=next;
      if(pages.length>1000) return redirect('meta_too_many_assets');
    } while(after);
    // Only provider-supplied explicitly granted asset IDs can be looked up
    // directly. Never use a public Page search, client-provided ID, or an
    // account owned by a different Meta login.
    const validId=value=>(typeof value==='string' || Number.isSafeInteger(value)) && /^\d+$/.test(String(value));
    const granular=Array.isArray(checked.granular_scopes)?checked.granular_scopes:[];
    const targets=scope=>new Set(granular.filter(grant=>grant.scope===scope && Array.isArray(grant.target_ids)).flatMap(grant=>grant.target_ids.filter(validId).map(String)));
    const explicitlyRestricted=scope=>granular.some(grant=>grant.scope===scope && Array.isArray(grant.target_ids));
    const permits=(scope,...ids)=>!explicitlyRestricted(scope) || ids.some(id=>targets(scope).has(String(id)));
    const contentTasks=new Set(['CREATE_CONTENT','PROFILE_PLUS_CREATE_CONTENT','PROFILE_PLUS_FULL_CONTROL']);
    const canCreateContent=page=>Array.isArray(page.tasks) && page.tasks.some(task=>contentTasks.has(task));
    const byId=new Map();
    const addInstagram=async ig=>{
      byId.set(String(ig.id),{provider_account_id:String(ig.id),username:ig.username || null,display_name:ig.name || ig.username || 'Instagram Professional account',scopes:required,token_expires_at:checked.expires_at>0?new Date(checked.expires_at*1000).toISOString():null,access_token_ciphertext:await encryptToken(token,env.TOKEN_ENCRYPTION_KEY),refresh_token_ciphertext:null});
    };
    const addFacebook=async page=>{
      byId.set(String(page.id),{provider_account_id:String(page.id),username:null,display_name:page.name || 'Facebook Page',scopes:required,token_expires_at:null,access_token_ciphertext:await encryptToken(page.access_token,env.TOKEN_ENCRYPTION_KEY),refresh_token_ciphertext:null});
    };
    const graphGet=async (path,fields,bearer=token)=>{
      const endpoint=new URL(metaGraphBase(env)+'/'+path);
      endpoint.searchParams.set('fields',fields);
      return metaRequest(endpoint.toString(),{headers:{Authorization:'Bearer '+bearer}});
    };
    const quotaVerified=async id=>{
      try {
        const result=await graphGet(encodeURIComponent(id)+'/content_publishing_limit','quota_usage,config');
        return Array.isArray(result.data) && result.data.length>0 && result.data.some(row=>Number.isFinite(row.quota_usage));
      } catch {return false;}
    };
    const instagramAllowed=(ig,pageId)=>ig?.id && permits('instagram_basic',ig.id,pageId) && permits('instagram_content_publish',ig.id,pageId);
    for(const page of pages) {
      if(!page.id || !permits('pages_show_list',page.id) || !permits('pages_read_engagement',page.id)) continue;
      if(platform==='facebook' && canCreateContent(page) && page.access_token && permits('pages_manage_posts',page.id)) await addFacebook(page);
      else if(platform==='instagram' && instagramAllowed(page.instagram_business_account,page.id)) {
        const ig=page.instagram_business_account;
        // A Facebook Page task must not be the sole gate for Instagram.
        // For missing task metadata on a provider-listed Page, or an explicit
        // Instagram publishing grant, verify the read-only publishing-limit endpoint.
        if(canCreateContent(page) || ((!Array.isArray(page.tasks) || targets('instagram_content_publish').has(String(ig.id)) || targets('instagram_content_publish').has(String(page.id))) && await quotaVerified(String(ig.id)))) await addInstagram(ig);
      }
    }
    let directPages=0, directInstagram=0;
    if(!byId.size) {
      const pageIds=[...targets('pages_show_list')].filter(id=>permits('pages_read_engagement',id));
      const igIds=platform==='instagram'?[...targets('instagram_content_publish')].filter(id=>permits('instagram_basic',id)):[];
      // Keep the maximum number of extra Graph calls bounded on Workers Free.
      if(pageIds.length+igIds.length>10) return redirect('meta_too_many_assets');
      for(const id of pageIds) {
        if(platform==='facebook' && !targets('pages_manage_posts').has(id)) continue;
        let page;
        try {page=await graphGet(encodeURIComponent(id),'id,name,access_token'+(platform==='instagram'?',instagram_business_account{id,username,name}':''));}
        catch {continue;}
        if(String(page.id)!==id || !page.access_token) continue;
        directPages++;
        if(platform==='facebook') {
          // Direct Page nodes need not return tasks. Require an explicit
          // publishing grant and a valid Page token for this exact Page.
          const pageDebugUrl=new URL(metaGraphBase(env)+'/debug_token');
          pageDebugUrl.search=new URLSearchParams({input_token:page.access_token,access_token:env.META_APP_ID+'|'+env.META_APP_SECRET}).toString();
          const pageCheck=await metaRequest(pageDebugUrl.toString()).then(result=>result.data).catch(()=>null);
          if(!pageCheck?.is_valid || pageCheck.type!=='PAGE' || String(pageCheck.app_id)!==String(env.META_APP_ID) || (pageCheck.user_id && String(pageCheck.user_id)!==String(me.id)) || !Array.isArray(pageCheck.scopes) || !pageCheck.scopes.includes('pages_manage_posts')) continue;
          const pageMe=await graphGet('me','id',page.access_token).catch(()=>null);
          if(String(pageMe?.id)!==id || (pageCheck.profile_id && String(pageCheck.profile_id)!==id)) continue;
          await addFacebook(page);
        } else if(instagramAllowed(page.instagram_business_account,id) && await quotaVerified(String(page.instagram_business_account.id))) {
          await addInstagram(page.instagram_business_account);
        }
      }
      // Some Meta grants target the professional Instagram asset itself.
      // Check only explicit publishing targets, never arbitrary profile IDs.
      if(platform==='instagram' && !byId.size) {
        for(const id of igIds) {
          const ig=await graphGet(encodeURIComponent(id),'id,username,name').catch(()=>null);
          if(!ig?.username || String(ig.id)!==id || !await quotaVerified(id)) continue;
          directInstagram++;
          await addInstagram(ig);
        }
      }
    }
    if(!byId.size) {
      console.warn('Meta asset discovery found no eligible channels', {
        platform, pages:pages.length, contentCapable:pages.filter(canCreateContent).length,
        withPageToken:pages.filter(page=>Boolean(page.access_token)).length,
        withLinkedInstagram:pages.filter(page=>Boolean(page.instagram_business_account?.id)).length,
        taskMetadataMissing:pages.filter(page=>!Array.isArray(page.tasks)).length,
        grantedPageTargets:targets('pages_show_list').size,
        grantedInstagramTargets:targets('instagram_content_publish').size,
        directPages,directInstagram,hasBusinessManagement,
      });
      if(!pages.length && !targets('pages_show_list').size && !targets('instagram_content_publish').size && !hasBusinessManagement) return redirect('meta_business_permission_missing');
    }
    // Always show a selection/confirmation before locking the Meta identity.
    return completeChannelAuthorization(env,payload.userId,platform,[...byId.values()],redirect,{loginId:String(me.id),metaAppId:String(env.META_APP_ID),loginName:me.name || null});
  } catch (error) {console.error('Meta user connection failed:',error?.message === 'access_rules_unavailable'?'access rules unavailable':'provider request failed');return redirect('meta_connection_error');}
}

async function apiPublishYouTube(request, env, cors, trustedUser = null) {
  const user = trustedUser || await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  if (!env.MEDIA_BUCKET || !env.TOKEN_ENCRYPTION_KEY || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return json({ error: 'youtube_publishing_not_configured' }, 503, cors);
  }

  let input;
  try { input = await request.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
  const { media_id: mediaId, connected_account_id: accountId } = input || {};
  const title = String(input?.title || '').trim();
  const description = String(input?.description || '').trim();
  const tags = Array.isArray(input?.tags) ? input.tags.map(tag => String(tag).trim()).filter(Boolean).slice(0, 30) : [];
  const privacyStatus = ['private', 'unlisted', 'public'].includes(input?.privacy_status) ? input.privacy_status : 'public';
  const selfDeclaredMadeForKids = input?.selfDeclaredMadeForKids === true;
  const syntheticMediaMode = ['ask', 'yes', 'no'].includes(input?.youtubeSyntheticMediaMode)
    ? input.youtubeSyntheticMediaMode
    : 'ask';
  const containsSyntheticMedia = syntheticMediaMode === 'ask' ? null : syntheticMediaMode === 'yes';
  const hasPaidProductPlacement = input?.paidProductPlacementDetails?.hasPaidProductPlacement === true;
  const youtubeVideoBody = {
    snippet: { title, description, tags, categoryId: '22' },
    status: {
      privacyStatus,
      selfDeclaredMadeForKids,
      ...(containsSyntheticMedia === null ? {} : { containsSyntheticMedia }),
    },
    paidProductPlacementDetails: { hasPaidProductPlacement },
  };
  if (!mediaId || !accountId || !title || title.length > 100 || description.length > 5000) {
    return json({ error: 'invalid_publish_details', message: 'Choose a video and YouTube channel, and provide a title (up to 100 characters) and description (up to 5,000 characters).' }, 400, cors);
  }

  const [mediaResponse, accountResponse] = await Promise.all([
    fetch(env.SUPABASE_URL + '/rest/v1/media_files?select=id,object_key,filename,mime_type,size_bytes,status&id=eq.' + encodeURIComponent(mediaId) + '&user_id=eq.' + encodeURIComponent(user.id), { headers: supabaseHeaders(env) }),
    fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?select=id,platform,provider_account_id,display_name,status,token_expires_at,identity_verified_at&id=eq.' + encodeURIComponent(accountId) + '&user_id=eq.' + encodeURIComponent(user.id) + '&platform=eq.youtube', { headers: supabaseHeaders(env) }),
  ]);
  if (!mediaResponse.ok || !accountResponse.ok) return json({ error: 'publish_preflight_failed' }, 502, cors);
  const media = (await mediaResponse.json())[0];
  const account = (await accountResponse.json())[0];
  if (!media || media.status !== 'ready') return json({ error: 'media_not_ready' }, 404, cors);
  if (!account || account.status !== 'connected' || !account.identity_verified_at || (trustedUser && account.provider_account_id !== trustedUser.scheduledProviderId)) return json({ error: 'youtube_account_not_connected' }, 404, cors);
  const object = await env.MEDIA_BUCKET.get(media.object_key);
  if (!object) return json({ error: 'media_object_missing' }, 404, cors);

  let batchId;
  let jobId;
  let postId;
  try {
    const credentialRow = await getStoredCredentials(account.id, env);
    let accessToken = await decryptToken(credentialRow.access_token_ciphertext, env.TOKEN_ENCRYPTION_KEY);
    let refreshToken = credentialRow.refresh_token_ciphertext
      ? await decryptToken(credentialRow.refresh_token_ciphertext, env.TOKEN_ENCRYPTION_KEY)
      : null;
    const expired = account.token_expires_at && new Date(account.token_expires_at).getTime() <= Date.now() + 60000;
    if (expired) {
      if (!refreshToken) return json({ error: 'youtube_reauthorization_required' }, 401, cors);
      const refreshed = await refreshYouTubeAccessToken(refreshToken, env);
      accessToken = refreshed.access_token;
      await saveCredentials(account.id, accessToken, refreshToken, env);
      await fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?id=eq.' + encodeURIComponent(account.id), {
        method: 'PATCH',
        headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
        body: JSON.stringify({ token_expires_at: new Date(Date.now() + Number(refreshed.expires_in || 3600) * 1000).toISOString(), status: 'connected' }),
      });
    }

    postId = crypto.randomUUID();
    batchId = crypto.randomUUID();
    const platformPostId = crypto.randomUUID();
    jobId = crypto.randomUUID();
    const insert = async (table, row) => {
      const response = await fetch(env.SUPABASE_URL + '/rest/v1/' + table, {
        method: 'POST',
        headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
        body: JSON.stringify(row),
      });
      if (!response.ok) throw new Error('publish_record_create_failed:' + table);
    };
    await insert('posts', { id: postId, user_id: user.id, media_id: media.id, status: 'publishing' });
    await insert('platform_posts', { id: platformPostId, post_id: postId, platform: 'youtube', title, caption: description, tags });
    await insert('publishing_batches', { id: batchId, user_id: user.id, post_id: postId, status: 'processing', idempotency_key: request.headers.get('Idempotency-Key') || crypto.randomUUID() });
    await insert('publishing_jobs', { id: jobId, batch_id: batchId, user_id: user.id, platform_post_id: platformPostId, post_id: postId, connected_account_id: account.id, status: 'uploading' });

    const initResponse = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': media.mime_type,
        'X-Upload-Content-Length': String(media.size_bytes),
      },
      body: JSON.stringify(youtubeVideoBody),
    });
    if (initResponse.status === 401 && refreshToken) {
      const refreshed = await refreshYouTubeAccessToken(refreshToken, env);
      accessToken = refreshed.access_token;
      await saveCredentials(account.id, accessToken, refreshToken, env);
      const retryInit = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + accessToken,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': media.mime_type,
          'X-Upload-Content-Length': String(media.size_bytes),
        },
        body: JSON.stringify(youtubeVideoBody),
      });
      if (!retryInit.ok) throw new Error('youtube_upload_session_failed');
      const location = retryInit.headers.get('Location');
      if (!location) throw new Error('youtube_upload_session_missing');
      const uploaded = await fetch(location, { method: 'PUT', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': media.mime_type, 'Content-Length': String(media.size_bytes) }, body: object.body });
      const video = await uploaded.json().catch(() => ({}));
      if (!uploaded.ok || !video.id) throw new Error('youtube_video_upload_failed');
      return await finishYouTubePublish(video, { env, cors, user, postId, batchId, jobId, draftId: input.draft_id || null });
    }
    if (!initResponse.ok) throw new Error('youtube_upload_session_failed');
    const uploadUrl = initResponse.headers.get('Location');
    if (!uploadUrl) throw new Error('youtube_upload_session_missing');
    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': media.mime_type, 'Content-Length': String(media.size_bytes) },
      body: object.body,
    });
    const video = await uploadResponse.json().catch(() => ({}));
    if (!uploadResponse.ok || !video.id) throw new Error('youtube_video_upload_failed');
    return await finishYouTubePublish(video, { env, cors, user, postId, batchId, jobId, draftId: input.draft_id || null });
  } catch (error) {
    if (input?.draft_id) await recordDraftPlatformResult(env, user.id, input.draft_id, 'youtube', 'failed');
    if (jobId) await fetch(env.SUPABASE_URL + '/rest/v1/publishing_jobs?id=eq.' + encodeURIComponent(jobId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }),
      body: JSON.stringify({ status: 'failed', error_code: 'youtube_publish_failed', error_message: String(error.message || 'YouTube publishing failed').slice(0, 500) }),
    }).catch(() => {});
    if (postId) await fetch(env.SUPABASE_URL + '/rest/v1/posts?id=eq.' + encodeURIComponent(postId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify({ status: 'failed' }),
    }).catch(() => {});
    if (batchId) await fetch(env.SUPABASE_URL + '/rest/v1/publishing_batches?id=eq.' + encodeURIComponent(batchId), {
      method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify({ status: 'failed', completed_at: new Date().toISOString() }),
    }).catch(() => {});
    const reauth = error.status === 401 || error.message === 'youtube_reauthorization_required';
    return json({ error: reauth ? 'youtube_reauthorization_required' : 'youtube_publish_failed', message: reauth ? 'Reconnect your YouTube channel and try again.' : 'YouTube could not complete this upload. Check the video and channel, then try again.' }, reauth ? 401 : 502, cors);
  }
}

async function finishYouTubePublish(video, context) {
  const { env, cors, user, postId, batchId, jobId, draftId } = context;
  const videoUrl = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.id);
  const patch = async (table, id, body) => fetch(env.SUPABASE_URL + '/rest/v1/' + table + '?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH', headers: supabaseHeaders(env, { Prefer: 'return=minimal' }), body: JSON.stringify(body),
  });
  await Promise.all([
    patch('publishing_jobs', jobId, { status: 'published', provider_post_id: video.id, provider_post_url: videoUrl, error_code: null, error_message: null }),
    patch('publishing_batches', batchId, { status: 'completed', completed_at: new Date().toISOString() }),
    patch('posts', postId, { status: 'published', published_at: new Date().toISOString() }),
  ]);
  await recordDraftPlatformResult(env, user.id, draftId, 'youtube', 'published');
  return json({ ok: true, platform: 'youtube', video_id: video.id, url: videoUrl, status: 'published' }, 200, cors);
}

async function startYouTubeOAuth(request, env, cors) {
  if (!env.GOOGLE_CLIENT_ID || !env.OAUTH_STATE_SECRET) return json({ error: 'oauth_not_configured' }, 503, cors);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const nonce = base64url(crypto.getRandomValues(new Uint8Array(24)));
  const googleSub = googleIdentity(user);
  if (!googleSub) return json({error:'identity_verification_required'},403,cors);
  const state = await signState({ userId: user.id, googleSub, nonce, exp: Math.floor(Date.now() / 1000) + 600, provider: 'youtube' }, env.OAUTH_STATE_SECRET);
  const redirectUri = new URL('/oauth/google/callback', request.url).toString();
  const google = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  google.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES.join(' '),
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
    login_hint: googleSub,
    state,
  }).toString();
  return json({ authorization_url: google.toString() }, 200, { ...cors, 'Set-Cookie': 'pf_yt_state=' + state + '; HttpOnly; Secure; SameSite=None; Path=/oauth/google/callback; Max-Age=600' });
}


async function googleCallback(request, env) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const cookie = request.headers.get('Cookie') || '';
  const cookieState = cookie.split(';').map(x => x.trim()).find(x => x.startsWith('pf_yt_state='))?.slice('pf_yt_state='.length);
  const clearCookie = 'pf_yt_state=; HttpOnly; Secure; SameSite=Lax; Path=/oauth/google/callback; Max-Age=0';
  const appUrl = env.APP_URL || 'https://apnaflow.creovis.co';
  const redirect = (result) => new Response(null, { status: 302, headers: { Location: appUrl + '/?page=accounts&connection=' + encodeURIComponent(result), 'Set-Cookie': clearCookie, 'Cache-Control': 'no-store' } });

  try {
    if (!state || !cookieState || state !== cookieState) return redirect('youtube_state_error');
    const payload = await verifyState(state, env.OAUTH_STATE_SECRET);
    if (!payload || payload.provider !== 'youtube' || !payload.googleSub) return redirect('youtube_state_error');
    if (url.searchParams.get('error')) return redirect('youtube_denied');
    const code = url.searchParams.get('code');
    if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.TOKEN_ENCRYPTION_KEY) {
      return redirect('youtube_setup_error');
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: new URL('/oauth/google/callback', request.url).toString(),
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || !tokens.access_token) return redirect('youtube_token_error');
    if (!tokens.refresh_token) return redirect('youtube_refresh_required');

    // The login hint improves UX; the trusted UserInfo response is the actual security check.
    const infoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});
    const info=await infoResponse.json().catch(()=>null);
    if(!infoResponse.ok || !info?.sub || String(info.sub)!==String(payload.googleSub) || info.email_verified!==true) return redirect('youtube_google_account_mismatch');
    const channelResponse = await fetch('https://youtube.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true', {
      headers: { Authorization: 'Bearer ' + tokens.access_token },
    });
    const channelData = await channelResponse.json();
    if (!Array.isArray(channelData.items) || !channelData.items.some(channel => channel.id)) return redirect('youtube_no_channel');
    const candidates = await Promise.all(channelData.items.filter(channel => channel.id).map(async channel => ({
      provider_account_id: channel.id, username: channel.snippet?.customUrl || null, display_name: channel.snippet?.title || 'YouTube channel',
      scopes: tokens.scope ? tokens.scope.split(' ') : YOUTUBE_SCOPES,
      token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
      access_token_ciphertext: await encryptToken(tokens.access_token, env.TOKEN_ENCRYPTION_KEY),
      refresh_token_ciphertext: tokens.refresh_token ? await encryptToken(tokens.refresh_token, env.TOKEN_ENCRYPTION_KEY) : null,
    })));
    return completeChannelAuthorization(env, payload.userId, 'youtube', candidates, redirect, {loginId:String(info.sub),metaAppId:null,loginName:null});
  } catch {
    return redirect('youtube_error');
  }
}

const scheduler = createScheduler({getUser,headers:supabaseHeaders,getEntitlement,publish:{instagram:apiPublishInstagramReel,facebook:apiPublishFacebookPageReel,youtube:apiPublishYouTube}});
export default {
  async scheduled(controller, env, ctx) {
    if (controller.cron === '0 * * * *') return cleanupExpiredMedia(env);
    if (controller.cron === '* * * * *' && env.SCHEDULING_ENABLED === 'true') return scheduler.run(env);
  },
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const cors = corsHeaders(origin, env);
    if (request.method === 'OPTIONS') {
      if (origin && !cors['access-control-allow-origin']) return json({ error: 'origin_not_allowed' }, 403);
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') {
      return json({ ok: true, service: 'postflow-api', environment: env.APP_ENV || 'unknown', publishing: ['youtube', 'instagram_reels', 'facebook_page_reels'] }, 200, cors);
    }
    if (url.pathname === '/api/entitlement' && request.method === 'GET') return apiEntitlement(request, env, cors);
    // Do not switch this on until billing, renewals and the subscription screen are tested.
    if (env.SUBSCRIPTION_GATE_ENABLED === 'true' && (url.pathname.startsWith('/api/') || url.pathname.endsWith('/start'))) {
      const user = await getUser(request, env);
      if (!user) return json({ error: 'unauthorized' }, 401, cors);
      try {
        const entitlement = await getEntitlement(env, user.id);
        if (!entitlement.has_access) return json({ error: 'subscription_required', message: 'Your ApnaFlow subscription is not active.' }, 402, cors);
      } catch { return json({ error: 'access_rules_unavailable' }, 503, cors); }
    }
    if (url.pathname === '/api/scheduled-posts' || url.pathname.startsWith('/api/scheduled-posts/')) {
      if (env.SCHEDULING_ENABLED !== 'true') return json({error:'scheduling_unavailable'},503,cors);
      return scheduler.route(request,env,cors);
    }
    const choiceRoute = url.pathname.match(/^\/api\/channel-choices\/([0-9a-f-]{36})$/i);
    if (choiceRoute && ['GET', 'POST'].includes(request.method)) return apiChannelOptions(request, env, cors, choiceRoute[1]);
    const channelRoute = url.pathname.match(/^\/api\/accounts\/([0-9a-f-]{36})$/i);
    if (channelRoute && request.method === 'DELETE') return apiDisconnectChannel(request, env, cors, channelRoute[1]);
    if (url.pathname === '/oauth/google/callback' && request.method === 'GET') return googleCallback(request, env);
    if (url.pathname === '/oauth/meta/callback' && request.method === 'GET') return metaCallback(request, env);
    if (url.pathname === '/oauth/instagram/callback' && request.method === 'GET') return unifiedInstagramCallback(request, env);
    if (url.pathname === '/oauth/facebook/callback' && request.method === 'GET') return metaCallback(request, env);
    if (url.pathname === '/oauth/facebook/start' && request.method === 'POST') return startFacebookOAuth(request, env, cors);
    if (url.pathname.startsWith('/media/public/') && (request.method === 'GET' || request.method === 'HEAD')) return publicMediaDelivery(request, env, url.pathname.split('/').pop());
    if (url.pathname === '/oauth/instagram-standalone/callback' && request.method === 'GET') return standaloneInstagramCallback(request, env);
    if (url.pathname === '/oauth/instagram-standalone/start' && request.method === 'POST') return startStandaloneInstagramOAuth(request, env, cors);
    if (url.pathname === '/oauth/instagram-unified/start' && request.method === 'POST') return startUnifiedInstagramOAuth(request, env, cors);
    if (url.pathname === '/oauth/instagram/start' && request.method === 'POST') return startInstagramOAuth(request, env, cors);
    if (url.pathname === '/oauth/youtube/start' && request.method === 'POST') return startYouTubeOAuth(request, env, cors);
    if (url.pathname === '/api/accounts' && request.method === 'GET') return apiAccounts(request, env, cors);
    if (url.pathname === '/api/ai/generate' && request.method === 'POST') return apiGenerateContent(request, env, cors);
    if (url.pathname === '/api/media' && request.method === 'POST') return apiUploadMedia(request, env, cors);
    if (url.pathname === '/api/media' && request.method === 'GET') return apiMediaLibrary(request, env, cors);
    if (url.pathname.startsWith('/api/media/') && request.method === 'DELETE') return apiDeleteMedia(request, env, cors, url.pathname.split('/').pop());
    if (url.pathname === '/api/drafts' && request.method === 'GET') return apiListDrafts(request, env, cors);
    if (url.pathname === '/api/drafts' && request.method === 'POST') return apiSaveDraft(request, env, cors);
    if (url.pathname.startsWith('/api/drafts/') && request.method === 'PUT') return apiSaveDraft(request, env, cors, url.pathname.split('/').pop());
    if (url.pathname.startsWith('/api/drafts/') && request.method === 'DELETE') return apiDeleteDraft(request, env, cors, url.pathname.split('/').pop());
    if (url.pathname === '/api/history' && request.method === 'GET') return apiPublishingHistory(request, env, cors);
    if (url.pathname === '/api/youtube/publish' && request.method === 'POST') return apiPublishYouTube(request, env, cors);
    if (url.pathname === '/api/instagram/reels/publish' && request.method === 'POST') return apiPublishInstagramReel(request, env, cors);
    if (url.pathname === '/api/facebook/page-reels/publish' && request.method === 'POST') return apiPublishFacebookPageReel(request, env, cors);

    if (url.pathname.startsWith('/api/')) {
      return json({ error: 'not_implemented', message: 'This API route is not available yet.' }, 501, cors);
    }
    return json({ error: 'not_found' }, 404, cors);
  },
};
