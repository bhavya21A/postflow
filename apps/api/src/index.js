const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(value => value.trim()).filter(Boolean);
  const headers = {
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type, Idempotency-Key',
    'access-control-max-age': '86400',
    'vary': 'Origin',
  };
  if (origin && allowed.includes(origin)) headers['access-control-allow-origin'] = origin;
  return headers;
}

const YOUTUBE_SCOPES = [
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

async function apiAccounts(request, env, cors) {
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, cors);
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?select=id,platform,provider_account_id,username,display_name,status,scopes,token_expires_at,created_at&user_id=eq.' + encodeURIComponent(user.id) + '&order=created_at.desc', {
    headers: supabaseHeaders(env),
  });
  if (!response.ok) return json({ error: 'accounts_unavailable' }, 502, cors);
  return json({ accounts: await response.json() }, 200, cors);
}

async function startYouTubeOAuth(request, env) {
  if (!env.GOOGLE_CLIENT_ID || !env.OAUTH_STATE_SECRET) return json({ error: 'oauth_not_configured' }, 503);
  const user = await getUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const nonce = base64url(crypto.getRandomValues(new Uint8Array(24)));
  const state = await signState({ userId: user.id, nonce, exp: Math.floor(Date.now() / 1000) + 600 }, env.OAUTH_STATE_SECRET);
  const redirectUri = new URL('/oauth/google/callback', request.url).toString();
  const google = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  google.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES.join(' '),
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent select_account',
    state,
  }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: google.toString(),
      'Set-Cookie': 'pf_yt_state=' + state + '; HttpOnly; Secure; SameSite=Lax; Path=/oauth/google/callback; Max-Age=600',
      'Cache-Control': 'no-store',
    },
  });
}

async function googleCallback(request, env) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const cookie = request.headers.get('Cookie') || '';
  const cookieState = cookie.split(';').map(x => x.trim()).find(x => x.startsWith('pf_yt_state='))?.slice('pf_yt_state='.length);
  const clearCookie = 'pf_yt_state=; HttpOnly; Secure; SameSite=Lax; Path=/oauth/google/callback; Max-Age=0';
  const appUrl = env.APP_URL || 'https://postflow-z5i.pages.dev';
  const redirect = (result) => new Response(null, { status: 302, headers: { Location: appUrl + '/?page=accounts&connection=' + encodeURIComponent(result), 'Set-Cookie': clearCookie, 'Cache-Control': 'no-store' } });

  try {
    if (!state || !cookieState || state !== cookieState) return redirect('youtube_state_error');
    const payload = await verifyState(state, env.OAUTH_STATE_SECRET);
    if (!payload) return redirect('youtube_state_error');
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

    const channelResponse = await fetch('https://youtube.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true', {
      headers: { Authorization: 'Bearer ' + tokens.access_token },
    });
    const channelData = await channelResponse.json();
    const channel = channelData.items?.[0];
    if (!channel?.id) return redirect('youtube_no_channel');

    const accountResponse = await fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?on_conflict=user_id,platform,provider_account_id', {
      method: 'POST',
      headers: supabaseHeaders(env, { Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        user_id: payload.userId,
        platform: 'youtube',
        provider_account_id: channel.id,
        username: channel.snippet?.customUrl || null,
        display_name: channel.snippet?.title || 'YouTube channel',
        status: 'connected',
        scopes: tokens.scope ? tokens.scope.split(' ') : YOUTUBE_SCOPES,
        token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
      }),
    });
    if (!accountResponse.ok) return redirect('youtube_save_error');
    const accounts = await accountResponse.json();
    const account = accounts[0];
    if (!account?.id) return redirect('youtube_save_error');

    const stored = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/postflow_store_provider_credentials', {
      method: 'POST',
      headers: supabaseHeaders(env),
      body: JSON.stringify({
        p_connected_account_id: account.id,
        p_access_token_ciphertext: await encryptToken(tokens.access_token, env.TOKEN_ENCRYPTION_KEY),
        p_refresh_token_ciphertext: tokens.refresh_token ? await encryptToken(tokens.refresh_token, env.TOKEN_ENCRYPTION_KEY) : null,
        p_encryption_key_version: 'v1',
      }),
    });
    if (!stored.ok) {
      await fetch(env.SUPABASE_URL + '/rest/v1/connected_accounts?id=eq.' + encodeURIComponent(account.id), { method: 'DELETE', headers: supabaseHeaders(env) });
      return redirect('youtube_save_error');
    }
    return redirect('youtube_connected');
  } catch {
    return redirect('youtube_error');
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const cors = corsHeaders(origin, env);
    if (request.method === 'OPTIONS') {
      if (origin && !cors['access-control-allow-origin']) return json({ error: 'origin_not_allowed' }, 403);
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') {
      return json({ ok: true, service: 'postflow-api', environment: env.APP_ENV || 'unknown', publishing: 'not_configured' }, 200, cors);
    }
    if (url.pathname === '/oauth/google/callback' && request.method === 'GET') return googleCallback(request, env);
    if (url.pathname === '/oauth/youtube/start' && request.method === 'POST') return startYouTubeOAuth(request, env);
    if (url.pathname === '/api/accounts' && request.method === 'GET') return apiAccounts(request, env, cors);

    if (url.pathname.startsWith('/api/')) {
      return json({ error: 'not_implemented', message: 'This API route is not available yet.' }, 501, cors);
    }
    return json({ error: 'not_found' }, 404, cors);
  },
};
