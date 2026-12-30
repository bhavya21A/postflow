import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const css=read('channel-settings.css');
const app=read('App.jsx');
const global=read('styles.css');
const luminance=hex=>hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('channel settings are scoped to the three platform routes and loaded after legacy rules',()=>{
  const scope='.app-shell:is([data-page="channel-instagram"],[data-page="channel-youtube"],[data-page="channel-facebook"])';
  assert.ok(css.includes(scope+' .main-area'));
  assert.match(css,/\.main-area\s*\{\s*background: var\(--pc-bg\)/);
  assert.match(css,/\[data-theme="light"\]\s*\{\s*color-scheme: light/);
  assert.match(app,/focusedChannel \? ' channel-settings-page' : ''/);
  assert.match(read('main.jsx'),/import '\.\/sidebar-rail\.css';\s*import '\.\/channel-settings\.css';/);
  assert.match(css,/background: var\(--pc-bg\) !important;[\s\S]*color: var\(--pc-text\) !important/);
});
test('channel colors use the existing dashboard palette with readable text contrast',()=>{
  const dark=global.slice(global.indexOf('/* PostCircuit dashboard visual system'),global.indexOf('.app-shell, .app-shell *'));
  const themeBlocks=dark.match(/\.app-shell(?:\[data-theme="light"\])?\s*\{[^}]+\}/g);
  assert.equal(themeBlocks.length,2);
  for(const block of themeBlocks){
    const token=name=>block.match(new RegExp('--pc-'+name+': (#[a-fA-F0-9]{6})'))[1];
    for(const fg of ['text','muted','subtle']) for(const bg of ['bg','surface','surface-soft']) assert.ok(contrast(token(fg),token(bg))>=4.5,fg+' on '+bg);
    assert.ok(contrast(token('accent-ink'),token('accent'))>=4.5);
    assert.ok(contrast(token('accent-ink'),token('accent-strong'))>=4.5);
  }
});
test('all connection actions and publishing preferences remain present',()=>{
  const accounts=app.slice(app.indexOf('function Accounts('),app.indexOf('function formatBytes'));
  for(const platform of ['youtube','instagram','facebook']) assert.ok(accounts.includes('/oauth/'+platform+'/start'));
  for(const key of ['youtube_visibility','youtube_made_for_kids','youtube_synthetic_media_mode','youtube_paid_promotion','instagram_share_to_feed']) assert.ok(accounts.includes("updateChannelDefault('"+key+"'"));
  assert.match(accounts,/from\('publishing_preferences'\)\.upsert/);
  assert.match(accounts,/focusPlatform !== 'facebook' && <div className="publishing-defaults-actions"/);
});

test('Creator channel controls reconnect the reserved account rather than advertising a swap',()=>{
 const accounts=app.slice(app.indexOf('function Accounts('),app.indexOf('function formatBytes'));
 assert.doesNotMatch(accounts,/Change or reconnect|Connecting replaces the existing channel|select another authorized channel/);
 for(const name of ['Instagram','YouTube','Facebook']) assert.ok(accounts.includes('Reconnect '+name));
 assert.match(accounts,/account\.identity_verified_at/);
 assert.match(accounts,/linked\.status !== 'revoked'/);
 assert.match(accounts,/Use Facebook-linked Instagram/);
 assert.match(accounts,/channel_slot_locked/);
});

test('Instagram reconnect offers alternate authorization without advertising a new account slot',()=>{
 assert.match(app,/onClick=\{requestInstagramConnection\}/);
 assert.match(app,/instagramMethodOpen && canChooseInstagramMethod/);
 assert.match(app,/Continue with Meta/);
 assert.match(app,/Choose Instagram or Facebook in Meta’s login screen/);
 assert.match(app,/unified:'\/oauth\/instagram-unified\/start'/);
 assert.match(app,/standalone:'\/oauth\/instagram-standalone\/start'/);
 assert.match(app,/Use Facebook-linked Instagram/);
 assert.match(app,/No additional account can be added/);
 assert.match(app,/instagramUsesUnified \|\| metaBinding\?\.instagram_bound === true/);
 assert.doesNotMatch(app,/Use Instagram-only authorization/);
});
