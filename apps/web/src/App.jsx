import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import WorkspaceTopbar from './WorkspaceTopbar.jsx';
import { sessionKey, overviewGreeting, overviewMembership } from './onboarding.js';
import ApnaFlowLanding from './ApnaFlowLanding.jsx';
import { isConnectedAccount, postOutcome, destinationOutcome, postDate, recentPosts, activityBuckets, hasDraftMetadata, validStorage } from './overview-data.js';
import {
  Activity, ArrowRight, Bell, Check, ChevronDown, CircleHelp,
  Clock3, CloudUpload, Command, FileVideo2, Film, Gauge, Instagram, LayoutDashboard, PanelLeftOpen, PanelLeftClose,
  Link2, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles,
  Youtube, Facebook, X, Play, Upload, WandSparkles, LogOut, SlidersHorizontal, Sun, Moon, ChevronRight, RefreshCw, AlertCircle, Circle, HardDrive
} from 'lucide-react';

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'create', label: 'Create post', icon: Plus },
  { id: 'library', label: 'Media library', icon: Film },
  { id: 'history', label: 'Publishing history', icon: Clock3 },
  { id: 'terms', label: 'Terms & storage', icon: ShieldCheck },
];
const platforms = [
  { id: 'instagram', name: 'Instagram', detail: 'Reels', icon: Instagram, tone: 'instagram' },
  { id: 'youtube', name: 'YouTube', detail: 'Videos & Shorts', icon: Youtube, tone: 'youtube' },
  { id: 'facebook', name: 'Facebook', detail: 'Page Reels', icon: Facebook, tone: 'facebook' },
];

const DEFAULT_PUBLISHING_SETTINGS = {
  youtube_visibility: 'public',
  youtube_made_for_kids: false,
  youtube_synthetic_media_mode: 'ask',
  youtube_paid_promotion: false,
  instagram_reel_type: 'normal',
  instagram_share_to_feed: true,
  instagram_graduation_strategy: 'manual',
};

function Brand({ light = false }) {
  return <div className={`brand ${light ? 'brand-light' : ''}`}><img className="brand-mark-image" src="/postcircuit-mark.svg" alt="" /><span>postcircuit</span></div>;
}

function Sidebar({ page, setPage, user, collapsed, onToggle, onClose }) {
  return <><div className={`sidebar-backdrop ${collapsed ? "" : "visible"}`} onClick={onClose}/><aside id="workspace-sidebar" aria-label="Workspace navigation" className={`sidebar ${collapsed ? "collapsed" : ""}`}>
    <button type="button" className="sidebar-collapse-button" onClick={onToggle} aria-expanded={!collapsed} aria-controls="workspace-sidebar" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <PanelLeftOpen size={19} aria-hidden="true"/> : <PanelLeftClose size={19} aria-hidden="true"/>}</button>
    <div className="sidebar-brand"><Brand/><span className="workspace-tag">WORKSPACE</span></div>
    <div className="workspace-switch" title="My workspace · Personal space"><div className="workspace-avatar">{(user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "U")[0].toUpperCase()}</div><div><b>My workspace</b><small>Personal space</small></div><ChevronDown size={15}/></div>
    <div className="nav-caption">WORKSPACE</div>
    <div className="nav-list">{navItems.map(item => <button key={item.id} title={item.label} aria-label={item.label} aria-current={page === item.id ? "page" : undefined} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); onClose(); }}><item.icon size={17}/><span>{item.label}</span></button>)}</div>
    <div className="nav-caption channels-caption">CHANNEL SETTINGS </div>
    {platforms.map(p => <button className={`channel-nav ${page === "channel-" + p.id ? "active" : ""}`} key={p.id} onClick={() => { setPage("channel-" + p.id); onClose(); }} title={p.name + " settings"} aria-label={p.name + " settings"} aria-current={page === "channel-" + p.id ? "page" : undefined}><span className={`platform-icon ${p.tone}`}><p.icon size={15}/></span><span>{p.name}</span></button>)}
    <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Get help setting up your channels.</p><button onClick={() => setPage('accounts')}>View setup guide <ArrowRight size={13}/></button></div><button className={`nav-item ${page === "settings" ? "active" : ""}`} title="Settings" aria-label="Settings" aria-current={page === "settings" ? "page" : undefined} onClick={() => { setPage('settings'); onClose(); }}><Settings2 size={17}/><span>Settings</span></button><div className="user-row" title={user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "Your account"}><div className="user-avatar">{((user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "U").split(/\s+/).map(part => part[0]).slice(0,2).join('')).toUpperCase()}</div><div className="user-identity"><b>{user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || "Your account"}</b><small>{user?.email || "Signed-in account"}</small></div></div></div>
  </aside></>;
}

const OVERVIEW_STATUS = {
  published: 'Published', partial: 'Partially published', failed: 'Failed',
  pending: 'In progress', draft: 'Draft', unknown: 'Not reported',
};

function OverviewStatus({ status }) {
  return <span className={'ov-status ov-status-' + status}><i/>{OVERVIEW_STATUS[status] || OVERVIEW_STATUS.unknown}</span>;
}

function OverviewAction({ onClick, children }) {
  return <button className="ov-link" onClick={onClick}>{children}<ArrowRight size={15} aria-hidden="true"/></button>;
}

function StatCard({ label, value, note, icon: Icon, onClick }) {
  return <button type="button" className="ov-stat" onClick={onClick}>
    <span className="ov-stat-head"><span>{label}</span><Icon size={19} strokeWidth={1.7} aria-hidden="true"/></span>
    <strong>{value}</strong>
    <span className="ov-stat-foot">{note}<ArrowRight size={15} aria-hidden="true"/></span>
  </button>;
}

function OverviewEmpty({ icon: Icon, title, description, action, onAction }) {
  return <div className="ov-empty"><span className="ov-empty-icon"><Icon size={22} strokeWidth={1.7}/></span><div><b>{title}</b><p>{description}</p></div>{action && <OverviewAction onClick={onAction}>{action}</OverviewAction>}</div>;
}

function PublishingActivity({ history, loading, setPage }) {
  const [days, setDays] = useState(14);
  const buckets = activityBuckets(history || [], days);
  const totals = buckets.reduce((sum, bucket) => ({
    published: sum.published + bucket.published, attention: sum.attention + bucket.attention, pending: sum.pending + bucket.pending,
  }), { published: 0, attention: 0, pending: 0 });
  const total = totals.published + totals.attention + totals.pending;
  const max = Math.max(4, Math.ceil(Math.max(...buckets.map(b => b.published + b.attention + b.pending)) / 4) * 4);
  const tickIndexes = new Set([0, Math.round((days - 1) / 3), Math.round((days - 1) * 2 / 3), days - 1]);
  const shortDate = date => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return <section className="ov-panel ov-activity" aria-labelledby="ov-activity-title">
    <div className="ov-panel-head"><div><h2 id="ov-activity-title">Publishing activity</h2><p>Daily results from your latest publishing records</p></div><div className="ov-period" role="group" aria-label="Activity period">{[14, 30].map(value => <button key={value} aria-pressed={days === value} onClick={() => setDays(value)}>{value}D</button>)}</div></div>
    {loading ? <OverviewEmpty icon={Activity} title="Loading publishing activity…" description="Fetching saved publishing records."/> : history === null ? <OverviewEmpty icon={Activity} title="Activity unavailable" description="Refresh the overview to try again."/> : <>
      <div className="ov-activity-summary"><strong>{totals.published}</strong><div><b>Published</b><span>Last {days} days · {total} {total === 1 ? 'record' : 'records'}</span></div></div>
      <div className="ov-chart" role="group" aria-label={'Publishing activity for the last ' + days + ' days'}>
        <div className="ov-chart-axis" aria-hidden="true">{[max, max * .75, max * .5, max * .25, 0].map(tick => <span key={tick}>{tick}</span>)}</div>
        <div className="ov-chart-body">
          <div className="ov-chart-grid" aria-hidden="true">{[0, 1, 2, 3, 4].map(tick => <i key={tick}/>)}</div>
          <div className="ov-chart-bars" style={{ '--ov-days': days }}>{buckets.map(bucket => <div key={bucket.date.toISOString()} className="ov-chart-day" role="img" aria-label={shortDate(bucket.date) + ': ' + bucket.published + ' published, ' + bucket.attention + ' need attention, ' + bucket.pending + ' in progress'} title={shortDate(bucket.date) + ' • ' + bucket.published + ' published · ' + bucket.attention + ' need attention · ' + bucket.pending + ' in progress'}>
            <div className="ov-bar-stack">{bucket.pending > 0 && <i className="ov-bar-pending" style={{ height: bucket.pending / max * 100 + '%' }}/>} {bucket.attention > 0 && <i className="ov-bar-attention" style={{ height: bucket.attention / max * 100 + '%' }}/>} {bucket.published > 0 && <i className="ov-bar-published" style={{ height: bucket.published / max * 100 + '%' }}/>}</div>
          </div>)}</div>
          {!total && <div className="ov-chart-empty">No publishing activity in this period.</div>}
          <div className="ov-chart-labels" style={{ '--ov-days': days }} aria-hidden="true">{buckets.map((bucket, index) => <span key={index}>{tickIndexes.has(index) ? shortDate(bucket.date) : ''}</span>)}</div>
        </div>
      </div>
      <div className="ov-chart-footer"><div className="ov-legend"><span><i className="ov-bar-published"/>Published</span><span><i className="ov-bar-attention"/>Needs attention</span><span><i className="ov-bar-pending"/>In progress</span></div><OverviewAction onClick={() => setPage('history')}>History</OverviewAction></div>
    </>}
  </section>;
}

function Overview({ setPage, user, firstSession, entitlement }) {
  const { apiBase, getHeaders } = useApiSession();
  const userId = user.id;
  const [stats, setStats] = useState({ media: null, history: null, accounts: null });
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [draftCount, setDraftCount] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setErrors([]);
    setStats({ media: null, history: null, accounts: null });
    (async () => {
      try {
        const headers = await getHeaders();
        const endpoints = ['media', 'history', 'accounts'];
        const results = await Promise.allSettled(endpoints.map(async key => {
          const response = await fetch(apiBase + '/api/' + key, { headers, signal: controller.signal });
          const payload = await response.json();
          // The media API may return the user's library even if the bucket usage scan fails.
          if (key === 'media' && !response.ok && Array.isArray(payload.media) && payload.error === 'storage_usage_unavailable') {
            return { media: payload.media, storage: null };
          }
          if (!response.ok || !Array.isArray(payload[key])) throw new Error(key + ' unavailable');
          return payload;
        }));
        if (!active) return;
        const next = {};
        const failed = [];
        results.forEach((result, index) => {
          const key = endpoints[index];
          next[key] = result.status === 'fulfilled' ? result.value : null;
          if (result.status === 'rejected') failed.push(({media: 'media library', history: 'publishing history', accounts: 'channel connections'})[key]);
          else if (key === 'media' && !validStorage(result.value.storage)) failed.push('storage usage');
        });
        setStats(next);
        setErrors(failed);
      } catch {
        if (active) setErrors(['workspace data']);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; controller.abort(); };
  }, [apiBase, userId, refreshKey]);

  useEffect(() => {
    let active = true;
    const draftKey = 'postcircuit:create-draft:' + userId;
    const readDraft = async () => {
      try {
        const metadata = JSON.parse(localStorage.getItem(draftKey) || '{}');
        const count = hasDraftMetadata(metadata) ? 1 : (await loadDraftVideo(draftKey) ? 1 : 0);
        if (active) setDraftCount(count);
      } catch {
        if (active) setDraftCount(null);
      }
    };
    readDraft();
    window.addEventListener('focus', readDraft);
    window.addEventListener('storage', readDraft);
    return () => { active = false; window.removeEventListener('focus', readDraft); window.removeEventListener('storage', readDraft); };
  }, [userId, refreshKey]);

  const media = stats.media?.media ?? null;
  const history = stats.history?.history ?? null;
  const accounts = stats.accounts?.accounts ?? null;
  const published = history?.filter(post => postOutcome(post) === 'published').length;
  const connected = accounts === null ? null : platforms.filter(platform => accounts.some(account => account.platform === platform.id && isConnectedAccount(account))).length;
  const recent = recentPosts(history || []).slice(0, 5);
  const storage = validStorage(stats.media?.storage) ? stats.media.storage : null;
  const usage = storage ? storage.used_bytes / storage.limit_bytes * 100 : null;
  const draftNote = draftCount === null ? 'Saved draft not yet available' : draftCount ? 'Continue your saved post' : 'No saved draft on this device';
  const greeting = overviewGreeting(user, firstSession);
  const membership = overviewMembership(entitlement);
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtDate = post => postDate(post)?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) || 'Date unavailable';
  const statValue = value => loading ? '…' : value ?? '—';
  const onboarding = [
    { done: connected > 0, label: 'Connect a channel', copy: 'Choose a publishing destination.', page: 'accounts', action: 'Connect' },
    { done: (media?.length || 0) > 0 || draftCount > 0 || (history?.length || 0) > 0, label: 'Prepare a video', copy: 'Upload a video or create a draft.', page: 'create', action: 'Create' },
    { done: published > 0, label: 'Publish your first post', copy: 'Send a video to a connected channel.', page: 'create', action: 'Publish' },
  ];
  const canShowOnboarding = !loading && accounts !== null && media !== null && history !== null && draftCount !== null;
  const complete = onboarding.filter(step => step.done).length;
  return <div className="page-content ov-page" aria-busy={loading}>
    <div className="ov-welcome"><div><div className="ov-date">{dateLabel}</div><h1>{greeting}<span>.</span></h1><p>{firstSession === true ? 'Connect your channels and prepare your first post.' : 'Track your videos, connected channels and publishing results.'}</p>{membership && <p className="ov-membership">{membership}</p>}</div><div className="ov-welcome-actions"><button type="button" className="ov-refresh" onClick={() => setRefreshKey(key => key + 1)} disabled={loading} title="Refresh overview" aria-label="Refresh overview"><RefreshCw size={17}/></button><button className="button button-primary ov-create" onClick={() => setPage('create')}><Plus size={19}/> Create post</button></div></div>
    {errors.length > 0 && <div className="ov-notice" role="alert"><AlertCircle size={19}/><span>Could not load {errors.join(', ')}. Other available data is shown below.</span><OverviewAction onClick={() => setRefreshKey(key => key + 1)}>Retry</OverviewAction></div>}
    <section className="ov-stats" aria-label="Workspace totals">
      <StatCard label="Videos in library" value={statValue(media?.length)} note={media === null ? (loading ? 'Loading library' : 'Library unavailable') : 'Ready in your library'} icon={FileVideo2} onClick={() => setPage('library')}/>
      <StatCard label="Published posts" value={statValue(published)} note={history === null ? (loading ? 'Loading history' : 'History unavailable') : history.length >= 100 ? 'Latest 100 records' : 'Successfully published'} icon={Activity} onClick={() => setPage('history')}/>
      <StatCard label="Connected channels" value={connected === null ? statValue(null) : connected + ' / ' + platforms.length} note={accounts === null ? (loading ? 'Checking connections' : 'Connections unavailable') : 'Publishing destinations'} icon={Link2} onClick={() => setPage('accounts')}/>
      <StatCard label="Drafts" value={draftCount ?? '—'} note={draftNote} icon={Clock3} onClick={() => setPage('create')}/>
    </section>
    {canShowOnboarding && complete < onboarding.length && <section className="ov-panel ov-onboarding" aria-label="Getting started"><div className="ov-panel-head"><div><h2>{firstSession === true ? 'Your first steps' : 'Get ready to publish'}</h2><p>{complete} of {onboarding.length} steps complete</p></div><span className="ov-setup-progress" aria-label={complete + ' of 3 steps complete'}>{onboarding.map(step => <i className={step.done ? 'done' : ''} key={step.label}/>)}</span></div><div className="ov-setup-steps">{onboarding.map(step => <div className="ov-setup-step" key={step.label}><span className={'ov-step-icon ' + (step.done ? 'done' : '')}>{step.done ? <Check size={15}/> : <Circle size={15}/>}</span><div><b>{step.label}</b><p>{step.copy}</p></div>{!step.done && <OverviewAction onClick={() => setPage(step.page)}>{step.action}</OverviewAction>}</div>)}</div></section>}
    <div className="ov-main-grid">
      <PublishingActivity history={history} loading={loading} setPage={setPage}/>
      <section className="ov-panel ov-channels" aria-labelledby="ov-channels-title"><div className="ov-panel-head"><div><h2 id="ov-channels-title">Connected channels</h2><p>Manage your publishing destinations</p></div><OverviewAction onClick={() => setPage('accounts')}>Manage</OverviewAction></div>
        <div className="ov-channel-list">{platforms.map(platform => {
          const matching = accounts?.filter(account => account.platform === platform.id) || [];
          const active = matching.filter(isConnectedAccount);
          const account = active[0] || matching[0];
          const name = account?.display_name || (account?.username ? (account.username.startsWith('@') ? account.username : '@' + account.username) : '');
          const status = accounts === null ? (loading ? 'Checking…' : 'Unavailable') : active.length ? 'Connected' : matching.length ? 'Needs attention' : 'Not connected';
          return <button type="button" className="ov-channel" key={platform.id} onClick={() => setPage('channel-' + platform.id)}><span className={'ov-platform-icon ' + platform.tone}><platform.icon size={22} strokeWidth={1.8}/></span><span className="ov-channel-copy"><b>{platform.name}</b><small title={name}>{name || platform.detail}{active.length > 1 ? ' +' + (active.length - 1) : ''}</small></span><span className={'ov-channel-state ' + (active.length ? 'ov-connected' : matching.length ? 'ov-needs-attention' : '')}><i/>{status}</span><ChevronRight size={15} className="ov-channel-arrow" aria-hidden="true"/></button>;
        })}</div>
        <div className="ov-channel-footer"><Link2 size={16}/><span>{accounts === null ? 'Connection status is not yet available.' : connected === platforms.length ? 'All supported platforms are connected.' : connected + ' of ' + platforms.length + ' platforms connected.'}</span></div>
      </section>
    </div>
    <section className="ov-panel ov-recent" aria-labelledby="ov-recent-title"><div className="ov-panel-head"><div><h2 id="ov-recent-title">Recent posts</h2><p>Latest publishing records and platform results</p></div><OverviewAction onClick={() => setPage('history')}>View history</OverviewAction></div>
      {loading ? <OverviewEmpty icon={Film} title="Loading posts…" description="Fetching your publishing history."/> : history === null ? <OverviewEmpty icon={Film} title="Publishing history unavailable" description="Refresh to load your recent posts."/> : recent.length ? <div className="ov-post-list"><div className="ov-post-table-head" aria-hidden="true"><span>Post</span><span>Destinations</span><span>Status</span><span>Date</span><span/></div>{recent.map(post => {
        const title = post.platforms?.find(destination => destination.title?.trim())?.title || post.media?.filename || 'Video post';
        return <article className="ov-post-row" key={post.id}><div className="ov-post-name"><span className="ov-file-icon"><FileVideo2 size={21} strokeWidth={1.7}/></span><div><b title={title}>{title}</b><small>{post.media?.filename && post.media.filename !== title ? post.media.filename : 'Video post'}</small></div></div><div className="ov-post-platforms">{(post.platforms || []).length ? post.platforms.map(destination => { const platform = platforms.find(p => p.id === destination.platform); const Icon = platform?.icon || Film; const status = destinationOutcome(destination); const label = platform?.name || destination.platform || 'Platform'; return <span className={'ov-destination ov-destination-' + status} key={destination.id} title={label + ' · ' + OVERVIEW_STATUS[status]}><Icon size={15}/><span>{label}</span><i aria-hidden="true"/><span className="ov-destination-state">{OVERVIEW_STATUS[status]}</span></span>; }) : <span className="ov-muted">Not reported</span>}</div><OverviewStatus status={postOutcome(post)}/><time className="ov-post-date" dateTime={postDate(post)?.toISOString()}>{fmtDate(post)}</time><button className="ov-post-detail" title="Open publishing history" aria-label={'View publishing history for ' + title} onClick={() => setPage('history')}><ChevronRight size={17}/></button></article>;
      })}</div> : <OverviewEmpty icon={Film} title="No posts yet" description="Your publishing history will appear here after your first publishing attempt." action="Create a post" onAction={() => setPage('create')}/>}
    </section>
    {storage && <section className="ov-panel ov-storage" aria-label="Shared media storage"><span className="ov-storage-icon"><HardDrive size={23}/></span><div className="ov-storage-copy"><h2>Shared R2 storage</h2><p>{formatBytes(storage.used_bytes)} of {formatBytes(storage.limit_bytes)} used across workspaces</p></div><div className="ov-storage-meter"><div><span>{usage > 0 && usage < .1 ? '<0.1' : usage.toFixed(1)}% used</span><span>{formatBytes(Math.max(0, storage.limit_bytes - storage.used_bytes))} available</span></div><div className="ov-storage-track" role="progressbar" aria-label="Shared R2 storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, usage)}><i style={{ width: Math.min(100, usage) + '%' }}/></div></div><OverviewAction onClick={() => setPage('library')}>Media library</OverviewAction></section>}
  </div>;
}


// Keep the current composer draft on this device, including the selected video.
// Draft text is stored in localStorage; video bytes are stored in IndexedDB.
function readComposerDraft(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      title: value.title || '',
      caption: value.caption || '',
      instagramCaption: value.instagramCaption || '',
      facebookCaption: value.facebookCaption || '',
      selected: Array.isArray(value.selected) ? value.selected : ['instagram', 'youtube'],
      privacyStatus: value.privacyStatus || 'public',
      youtubeMadeForKids: typeof value.youtubeMadeForKids === 'boolean' ? value.youtubeMadeForKids : false,
      youtubeSyntheticMedia: value.youtubeSyntheticMedia || 'ask',
      youtubePaidPromotion: typeof value.youtubePaidPromotion === 'boolean' ? value.youtubePaidPromotion : false,
      instagramReelType: value.instagramReelType || 'normal',
      instagramShareToFeed: typeof value.instagramShareToFeed === 'boolean' ? value.instagramShareToFeed : true,
      instagramGraduationStrategy: value.instagramGraduationStrategy || 'manual',
      uploadedMediaId: value.uploadedMediaId || '',
      scheduleTime: typeof value.scheduleTime === 'string' ? value.scheduleTime : '',
      publishMode: value.publishMode === 'schedule' ? 'schedule' : 'now',
      publishResults: Array.isArray(value.publishResults) ? value.publishResults.filter(result => typeof result === 'string') : [],
      youtubeTags: Array.isArray(value.youtubeTags) ? value.youtubeTags : [],
    };
  } catch {
    return { title: '', caption: '', instagramCaption: '', facebookCaption: '', selected: ['instagram', 'youtube'], privacyStatus: 'public', youtubeMadeForKids: false, youtubeSyntheticMedia: 'ask', youtubePaidPromotion: false, instagramReelType: 'normal', instagramShareToFeed: true, instagramGraduationStrategy: 'manual', uploadedMediaId: '' };
  }
}

function openDraftDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('postcircuit-local-drafts', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('videos')) request.result.createObjectStore('videos');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveDraftVideo(key, file) {
  const db = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('videos', 'readwrite');
    transaction.objectStore('videos').put(file, key);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}

async function loadDraftVideo(key) {
  const db = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction('videos', 'readonly').objectStore('videos').get(key);
    request.onsuccess = () => { const file = request.result || null; db.close(); resolve(file); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function deleteDraftVideo(key) {
  const db = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('videos', 'readwrite');
    transaction.objectStore('videos').delete(key);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Could not clear the saved draft video.')); };
  });
}

function inspectVideoFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => URL.revokeObjectURL(url);
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      cleanup();
      if (!width || !height) return reject(new Error('Could not read this video’s dimensions.'));
      resolve({
        width,
        height,
        duration,
        orientation: width === height ? 'square' : width > height ? 'landscape' : 'portrait',
      });
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('Could not read this video’s metadata.'));
    };
    video.src = url;
  });
}

function formatVideoDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(total / 60);
  const remainingSeconds = total % 60;
  return minutes + ':' + String(remainingSeconds).padStart(2, '0');
}

async function renderAdaptedVideo(file, mode, rotation) {
  if (!HTMLCanvasElement.prototype.captureStream || typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is not supported by this browser. Try the latest Chrome or Edge.');
  }
  const sourceUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  let stream = null;
  let audioContext = null;
  video.muted = false; video.volume = 1; video.playsInline = true; video.preload = 'auto'; video.src = sourceUrl;
  try {
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error('Could not open this video for processing.'));
    });
    const width = 1080, height = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not start the video renderer.');
    stream = canvas.captureStream(30);
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');
      {
        audioContext = new AudioContextClass();
        const source = audioContext.createMediaElementSource(video);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);
        destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
        await audioContext.resume();
      }
    } catch (audioError) {
      if (audioContext) await audioContext.close().catch(() => {});
      audioContext = null;
      console.error('Audio passthrough is unavailable for this browser:', audioError);
      throw new Error('PostCircuit could not capture this video’s audio. Try the original video or another browser.');
    }
    const mimeType = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('This browser cannot export a compatible video format.');
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    const finished = new Promise((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error('Video rendering failed. Please try again.'));
    });
    const draw = (fitMode, blur = false) => {
      const rotated = rotation === 90 || rotation === 270;
      const effectiveWidth = rotated ? video.videoHeight : video.videoWidth;
      const effectiveHeight = rotated ? video.videoWidth : video.videoHeight;
      const scale = fitMode === 'cover' ? Math.max(width / effectiveWidth, height / effectiveHeight) : Math.min(width / effectiveWidth, height / effectiveHeight);
      const drawWidth = video.videoWidth * scale, drawHeight = video.videoHeight * scale;
      ctx.save(); ctx.translate(width / 2, height / 2);
      if (rotation) ctx.rotate(rotation * Math.PI / 180);
      if (blur) ctx.filter = 'blur(38px) brightness(.62)';
      ctx.drawImage(video, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();
    };
    await video.play();
    recorder.start(250);
    await new Promise((resolve, reject) => {
      let raf = 0;
      const paint = () => {
        if (video.ended || video.paused) { cancelAnimationFrame(raf); resolve(); return; }
        ctx.fillStyle = '#09070f'; ctx.fillRect(0, 0, width, height);
        if (mode === 'blur') draw('cover', true);
        draw(mode === 'fill' ? 'cover' : 'contain');
        raf = requestAnimationFrame(paint);
      };
      video.onended = () => { cancelAnimationFrame(raf); resolve(); };
      video.onerror = () => { cancelAnimationFrame(raf); reject(new Error('The source video stopped unexpectedly.')); };
      paint();
    });
    if (recorder.state !== 'inactive') recorder.stop();
    const blob = await finished;
    if (!blob.size) throw new Error('The processed video is empty. Please try another file.');
    return new File([blob], file.name.replace(/\\.[^.]+$/, '') + '-vertical.webm', { type: mimeType, lastModified: Date.now() });
  } finally {
    video.pause();
    if (stream) stream.getTracks().forEach(track => track.stop());
    if (audioContext && audioContext.state !== 'closed') await audioContext.close().catch(() => {});
    URL.revokeObjectURL(sourceUrl);
  }
}

function CreatePost({ setPage, userId }) {
  const draftKey = 'postcircuit:create-draft:' + (userId || 'local');
  const initialDraft = readComposerDraft(draftKey);
  const [step, setStep] = useState(initialDraft.publishResults?.length ? 3 : 0);
  const [completed, setCompleted] = useState(false);
  const [publishMode, setPublishMode] = useState(initialDraft.publishMode || 'now');
  const [scheduleTime, setScheduleTime] = useState(initialDraft.scheduleTime || '');
  const [draftReady, setDraftReady] = useState(false);
  const [file, setFile] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [showInstagramReelPrompt, setShowInstagramReelPrompt] = useState(false);
  const [publishMessage, setPublishMessage] = useState('');
  const [publishedUrl, setPublishedUrl] = useState('');
  const [connectedAccounts, setConnectedAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [uploadedMediaId, setUploadedMediaId] = useState(initialDraft.uploadedMediaId);
  const [privacyStatus, setPrivacyStatus] = useState(initialDraft.privacyStatus);
  const [youtubeMadeForKids, setYoutubeMadeForKids] = useState(initialDraft.youtubeMadeForKids);
  const [youtubeSyntheticMedia, setYoutubeSyntheticMedia] = useState(initialDraft.youtubeSyntheticMedia);
  const [youtubePaidPromotion, setYoutubePaidPromotion] = useState(initialDraft.youtubePaidPromotion);
  const [instagramReelType, setInstagramReelType] = useState(initialDraft.instagramReelType);
  const [instagramShareToFeed, setInstagramShareToFeed] = useState(initialDraft.instagramShareToFeed);
  const [instagramGraduationStrategy, setInstagramGraduationStrategy] = useState(initialDraft.instagramGraduationStrategy);
  const [defaultsLoaded, setDefaultsLoaded] = useState(false);
  const apiBase = import.meta.env.VITE_API_URL || 'https://postflow-api.bhavya-studio.workers.dev';
  const [selected, setSelected] = useState(initialDraft.selected);
  const [caption, setCaption] = useState(initialDraft.caption);
  const [instagramCaption, setInstagramCaption] = useState(initialDraft.instagramCaption || '');
  const [facebookCaption, setFacebookCaption] = useState(initialDraft.facebookCaption || '');
  const [activeContentTab, setActiveContentTab] = useState('instagram');
  const [title, setTitle] = useState(initialDraft.title);
  const [youtubeTags, setYoutubeTags] = useState(initialDraft.youtubeTags || []);
  const [previewUrl, setPreviewUrl] = useState('');
  const [videoInfo, setVideoInfo] = useState(null);
  const [adaptMode, setAdaptMode] = useState('original');
  const [rotation, setRotation] = useState(0);
  const [processedFile, setProcessedFile] = useState(null);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState('');
  const [processingVideo, setProcessingVideo] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiResults, setAiResults] = useState(null);
  const [voiceDescription, setVoiceDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [writingTone, setWritingTone] = useState('natural');
  const [analyseVideoWithGemini, setAnalyseVideoWithGemini] = useState(true);
  const [aiProvider, setAiProvider] = useState('');
  const [publishResults, setPublishResults] = useState(initialDraft.publishResults || []);
  const stepHeading = useRef(null);
  const busy = publishing || processingVideo || aiGenerating;
  const availableTabs = platforms.filter(platform => selected.includes(platform.id));
  const contentTab = selected.includes(activeContentTab) ? activeContentTab : availableTabs[0]?.id || 'instagram';
  const steps = ['Video', 'Destinations', 'Content', 'Review & publish'];
  const connected = id => connectedAccounts.find(account => account.platform === id && account.status === 'connected');
  const allConnected = selected.length > 0 && selected.every(id => connected(id));
  const canAdvance = draftReady && !busy && (step === 0 ? Boolean(file) : step === 1 ? !accountsLoading && allConnected : true);
  const goToStep = next => {
    setStep(next);
    requestAnimationFrame(() => stepHeading.current?.focus());
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase.from('publishing_preferences').select('defaults').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        if (!active) return;
        const saved = { ...DEFAULT_PUBLISHING_SETTINGS, ...(data?.defaults || {}) };
        const hasExistingDraft = Boolean(initialDraft.uploadedMediaId || initialDraft.title || initialDraft.caption || initialDraft.instagramCaption || initialDraft.facebookCaption);
        if (!hasExistingDraft) {
          setPrivacyStatus(saved.youtube_visibility);
          setYoutubeMadeForKids(saved.youtube_made_for_kids);
          setYoutubeSyntheticMedia(saved.youtube_synthetic_media_mode);
          setYoutubePaidPromotion(saved.youtube_paid_promotion);
          setInstagramReelType(saved.instagram_reel_type);
          setInstagramShareToFeed(saved.instagram_share_to_feed);
          setInstagramGraduationStrategy(saved.instagram_graduation_strategy);
        }
      } catch (error) {
        console.warn('Publishing defaults could not be loaded. Using the built-in defaults until the preferences table is available.', error);
      } finally { if (active) setDefaultsLoaded(true); }
    })();
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session?.access_token) return;
        const response = await fetch(apiBase + '/api/accounts', { headers: { Authorization: 'Bearer ' + data.session.access_token } });
        const result = await response.json().catch(() => ({}));
        if (active && response.ok) setConnectedAccounts(result.accounts || []);
      } catch (error) {
        console.warn('Could not load connected publishing accounts:', error);
      } finally {
        if (active) setAccountsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [apiBase]);
  useEffect(() => {
    let active = true;
    loadDraftVideo(draftKey).then(savedFile => {
      if (!active || !savedFile) return;
      setFile(savedFile);
      setPreviewUrl(URL.createObjectURL(savedFile));
    }).catch(error => {
      console.error('Could not restore the saved composer video:', error);
    }).finally(() => {
      if (active) setDraftReady(true);
    });
    return () => { active = false; };
  }, [draftKey]);

  useEffect(() => {
    let active = true;
    if (!file) {
      setVideoInfo(null);
      return () => { active = false; };
    }
    inspectVideoFile(file).then(info => {
      if (active) setVideoInfo(info);
    }).catch(error => {
      if (active) {
        setVideoInfo(null);
        console.warn('Video metadata could not be read:', error);
      }
    });
    return () => { active = false; };
  }, [file]);

  useEffect(() => {
    if (!processedFile) {
      setProcessedPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(processedFile);
    setProcessedPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [processedFile]);

  useEffect(() => {
    if (!draftReady) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        title, caption, instagramCaption, facebookCaption, selected, privacyStatus, youtubeMadeForKids, youtubeSyntheticMedia, youtubePaidPromotion, instagramReelType, instagramShareToFeed, instagramGraduationStrategy, uploadedMediaId,
        fileName: file?.name || '', fileSize: file?.size || 0, fileType: file?.type || '',
        publishResults: completed ? [] : publishResults, youtubeTags, publishMode, scheduleTime,
      }));
    } catch (error) {
      console.error('Could not save the composer draft:', error);
    }
  }, [draftReady, draftKey, title, caption, instagramCaption, facebookCaption, selected, privacyStatus, youtubeMadeForKids, youtubeSyntheticMedia, youtubePaidPromotion, instagramReelType, instagramShareToFeed, instagramGraduationStrategy, uploadedMediaId, file, completed, publishResults, youtubeTags, publishMode, scheduleTime]);

  const requestPublish = () => {
    if (publishMode === 'schedule') {
      const when = Date.parse(scheduleTime);
      if (!Number.isFinite(when) || when < Date.now()+120000 || when > Date.now()+30*86400000) { setPublishMessage('Choose a time at least two minutes ahead and within 30 days.'); return; }
      publishSelectedChannels('normal', new Date(when).toISOString()); return;
    }
    if (selected.length === 1 && selected[0] === 'instagram') {
      setShowInstagramReelPrompt(true);
      return;
    }
    publishSelectedChannels('normal');
  };
  const publishSelectedChannels = async (reelType = 'normal', scheduledAt = null) => {
    if (!file) { setPublishMessage('Choose a video before publishing.'); return; }
    if (!selected.length) { setPublishMessage('Select at least one destination.'); return; }
    const publishFile = processedFile || file;
    setPublishing(true); setPublishResults([]); setPublishMessage('Preparing your video…'); setPublishedUrl('');
    const outcomes = []; const destinations = []; let firstUrl = ''; let attemptedDestination = false;
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      const authHeaders = { Authorization: 'Bearer ' + data.session.access_token };
      const accountsResponse = await fetch(apiBase + '/api/accounts', { headers: authHeaders });
      const accountsData = await accountsResponse.json().catch(() => ({}));
      if (!accountsResponse.ok) throw new Error('Could not load your connected channels.');
      const availableAccounts = accountsData.accounts || [];
      let mediaId = uploadedMediaId;
      if (!mediaId) {
        setPublishMessage('Uploading video to your private media library…');
        const uploadResponse = await fetch(apiBase + '/api/media', { method: 'POST', headers: { ...authHeaders, 'Content-Type': publishFile.type || 'video/mp4', 'X-File-Name': encodeURIComponent(publishFile.name), 'X-File-Size': String(publishFile.size) }, body: publishFile });
        const uploadData = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok || !uploadData.media?.id) throw new Error(uploadData.message || 'Could not upload the video. Please try again.');
        mediaId = uploadData.media.id; setUploadedMediaId(mediaId);
      }
      const cleanTitle = title.trim() || publishFile.name.split('.').slice(0, -1).join('.').slice(0, 100) || 'Video';
      for (const platform of selected) {
        const account = availableAccounts.find(item => item.platform === platform && item.status === 'connected');
        if (!account) { if (scheduledAt) throw new Error('Reconnect every selected channel before scheduling.'); outcomes.push(platform + ': skipped (connect an account first)'); continue; }
        const route = platform === 'youtube' ? '/api/youtube/publish' : platform === 'instagram' ? '/api/instagram/reels/publish' : '/api/facebook/page-reels/publish';
        const body = platform === 'youtube' ? { media_id: mediaId, connected_account_id: account.id, title: cleanTitle, description: caption, tags: youtubeTags, privacy_status: privacyStatus, selfDeclaredMadeForKids: youtubeMadeForKids, youtubeSyntheticMediaMode: youtubeSyntheticMedia, containsSyntheticMedia: youtubeSyntheticMedia === 'ask' ? null : youtubeSyntheticMedia === 'yes', paidProductPlacementDetails: { hasPaidProductPlacement: youtubePaidPromotion } } : platform === 'instagram' ? { media_id: mediaId, connected_account_id: account.id, caption: instagramCaption, share_to_feed: instagramShareToFeed, reel_type: reelType } : { media_id: mediaId, connected_account_id: account.id, title: cleanTitle, caption: facebookCaption };
        if (scheduledAt) { destinations.push({platform,payload:body}); continue; }
        setPublishMessage('Publishing to ' + (platform === 'instagram' ? 'Instagram Reels' : platform === 'facebook' ? 'Facebook Page Reels' : 'YouTube') + '…');
        attemptedDestination = true;
        const response = await fetch(apiBase + route, { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) outcomes.push(platform + ': failed — ' + (result.message || result.error || 'publishing failed'));
        else { outcomes.push(platform + ': published'); if (result.url && !firstUrl) firstUrl = result.url; }
      }
      if (scheduledAt) {
        const payload = {media_id:mediaId,scheduled_at:scheduledAt,destinations};
        const fingerprint = JSON.stringify(payload);
        const key = draftKey + ':schedule-request';
        let prior;
        try { prior = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
        const requestId = prior?.fingerprint === fingerprint ? prior.id : crypto.randomUUID();
        // Persist the request identity before submission so refresh/network retries cannot enqueue twice.
        localStorage.setItem(key,JSON.stringify({fingerprint,id:requestId}));
        setPublishMessage('Saving your scheduled posts…');
        const response=await fetch(apiBase+'/api/scheduled-posts',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:JSON.stringify({...payload,request_id:requestId})});
        const result=await response.json().catch(()=>({}));
        if(!response.ok || result.scheduled?.length!==destinations.length) throw new Error(result.message||'Schedule not confirmed. Check publishing history before retrying.');
        outcomes.push(...destinations.map(d=>d.platform+': scheduled'));
      }
      setPublishedUrl(firstUrl);
      setPublishResults(outcomes);
      setPublishMessage(scheduledAt ? 'Saved for ' + new Date(scheduledAt).toLocaleString() : outcomes.every(outcome => outcome.endsWith(': published')) ? 'Your post has been published.' : 'Review the individual destination results below.');

      // Keep the draft available unless every selected destination confirms success.
      // A video upload alone is not a completed post.
      const allDestinationsPublished = outcomes.length === selected.length
        && outcomes.every(outcome => outcome.endsWith(scheduledAt ? ': scheduled' : ': published'));
      if (allDestinationsPublished) {
        localStorage.removeItem(draftKey);
        try {
          await deleteDraftVideo(draftKey);
        } catch (cleanupError) {
          console.warn('The published draft video could not be removed from local storage:', cleanupError);
        }

        // Reset the composer so the next post starts as a fresh draft.
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setFile(null);
        setProcessedFile(null);
        setPreviewUrl('');
        setUploadedMediaId('');
        setTitle('');
        setYoutubeTags([]);
        setCaption('');
        setInstagramCaption('');
        setFacebookCaption('');
        setSelected(['instagram', 'youtube']);
        setDraftReady(true);
        setCompleted(scheduledAt ? 'scheduled' : true);
      }
    } catch (error) {
      setPublishMessage(error.message || 'Publishing failed. Please try again.');
      if (attemptedDestination || outcomes.length) {
        setPublishedUrl(firstUrl);
        setPublishResults([...outcomes, ...selected.filter(id => !outcomes.some(result => result.startsWith(id + ':'))).map(id => id + ': not confirmed — check publishing history before retrying')]);
      }
    }
    finally { setPublishing(false); }
  };
  const toggle = id => setSelected(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const onFile = e => {
    const next = e.target.files?.[0];
    if (!next) return;
    if (!next.type.startsWith('video/')) { alert('Please choose a video file.'); return; }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    e.target.value = '';
    setFile(next); setProcessedFile(null); setAdaptMode('original'); setRotation(0);
    setCompleted(false); setPublishResults([]); setPublishMessage(''); setPublishedUrl('');
    setUploadedMediaId(''); setPreviewUrl(URL.createObjectURL(next));
    saveDraftVideo(draftKey, next).catch(error => console.error('Could not save the selected video:', error));
  };
  const prepareAdaptedVideo = async () => {
    if (!file || (adaptMode === 'original' && rotation === 0)) return;
    setProcessingVideo(true); setPublishMessage('');
    try {
      const output = await renderAdaptedVideo(file, adaptMode === 'rotate' ? 'fit' : adaptMode, rotation);
      setProcessedFile(output); setUploadedMediaId('');
      setPublishMessage('Adapted copy ready. Check the preview audio before publishing.');
    } catch (error) {
      setPublishMessage(error.message || 'Could not process this video.');
    } finally { setProcessingVideo(false); }
  };
  const generateWithGemini = async () => {
    if (!file && !voiceDescription.trim()) {
      setAiMessage('Choose a video or add a spoken description first.');
      return;
    }
    setAiGenerating(true);
    setAiMessage(analyseVideoWithGemini && file ? 'Analysing your video and preparing platform content…' : 'Preparing platform content from your notes…');
    setAiResults(null);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      let mediaId = '';
      const analysisFile = processedFile || file;
      if (analysisFile && analyseVideoWithGemini) {
        mediaId = uploadedMediaId;
        if (!mediaId) {
          setAiMessage('Saving your video to your private media library…');
          const uploadResponse = await fetch(apiBase + '/api/media', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + data.session.access_token,
              'Content-Type': analysisFile.type || 'video/mp4',
              'X-File-Name': encodeURIComponent(analysisFile.name),
              'X-File-Size': String(analysisFile.size),
            },
            body: analysisFile,
          });
          const uploadData = await uploadResponse.json().catch(() => ({}));
          if (!uploadResponse.ok || !uploadData.media?.id) throw new Error('Could not save the video for Gemini analysis. Please try again.');
          mediaId = uploadData.media.id;
          setUploadedMediaId(mediaId);
        }
      }
      setAiMessage('Generating platform-specific content…');
      const response = await fetch(apiBase + '/api/ai/generate', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_id: mediaId,
          voice_description: voiceDescription.trim(),
          audience: targetAudience,
          tone: writingTone,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.content) throw new Error(result.message || 'Gemini could not generate the content.');
      setAiResults(result.content);
      setAiProvider(result.provider || '');
      setYoutubeTags(result.content.youtube?.tags || []);
      setTitle(result.content.youtube?.title || '');
      setCaption([result.content.youtube?.description || '', ...(result.content.youtube?.hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag)].filter(Boolean).join('\n\n'));
      setInstagramCaption([result.content.instagram?.caption || '', ...(result.content.instagram?.hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag)].filter(Boolean).join('\n\n'));
      setFacebookCaption([result.content.facebook?.caption || '', ...(result.content.facebook?.hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag)].filter(Boolean).join('\n\n'));
      setActiveContentTab('instagram');
      setAiMessage('Content generated. Review and edit each platform version in its tab.');
    } catch (error) {
      setAiMessage(error.message || 'Could not generate content. Please try again.');
    } finally {
      setAiGenerating(false);
    }
  };
  const applyAiVersion = (platform) => {
    const version = aiResults?.[platform];
    if (!version) return;
    if (platform === 'youtube') {
      setTitle(version.title || '');
      setYoutubeTags(version.tags || []);
      setCaption([version.description || '', ...(version.hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag)].filter(Boolean).join('\n\n'));
    } else {
      const text = [version.caption || '', ...(version.hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag)].filter(Boolean).join('\n\n');
      if (platform === 'instagram') setInstagramCaption(text);
      if (platform === 'facebook') setFacebookCaption(text);
    }
    setActiveContentTab(platform);
    setAiMessage(platform.charAt(0).toUpperCase() + platform.slice(1) + ' content is ready to edit in its tab.');
  };
  const resetVideoAdaptation = () => {
    setAdaptMode('original'); setRotation(0); setProcessedFile(null);
    setUploadedMediaId(''); setPublishMessage('');
  };
  const previewCaption = contentTab === 'youtube' ? caption : contentTab === 'facebook' ? facebookCaption : instagramCaption;
  const previewPlatform = platforms.find(p => p.id === contentTab);
  const previewSource = processedPreviewUrl || previewUrl;
  const failedPlatforms = publishResults.filter(result => !result.endsWith(': published') && !result.includes(': not confirmed')).map(result => result.split(':')[0]);
  const selectedSummary = selected.map(id => platforms.find(p => p.id === id)?.name).filter(Boolean).join(', ');
  return <div className="page-content create-page cp-page">
    <header className="cp-header"><div><h1>Create post<span className="accent-dot">.</span></h1><p>Prepare one video for the channels you choose.</p></div><span className="cp-draft"><Check size={15}/>{completed ? (completed === 'scheduled' ? 'Scheduled' : 'Published') : !draftReady ? 'Restoring draft…' : 'Local draft'}</span></header>
    <nav className="cp-steps" aria-label="Publishing steps">{steps.map((label, index) => <button key={label} type="button" className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined} disabled={busy || completed || publishResults.length > 0 || index > step} onClick={() => goToStep(index)}><span className="cp-step-number">{index < step ? <Check size={15}/> : index + 1}</span><span>{label}</span>{index < steps.length - 1 && <ChevronRight className="cp-step-arrow" size={16}/>}</button>)}</nav>
    <div className="cp-layout">
      <div className="cp-work">
        {completed ? <section className="cp-section"><div className="cp-success"><Check size={28}/></div><h2 ref={stepHeading} tabIndex={-1}>{completed === 'scheduled' ? 'Your post is scheduled!' : "You're published!"}</h2><p>{completed === 'scheduled' ? 'Your selected destinations have been queued. ApnaFlow will attempt to publish at the selected time, even when you are offline.' : 'Your selected destinations confirmed success. Your publishing history is preserved.'}</p>
          <div className="cp-results">{publishResults.map(result => <div key={result}><Check size={17}/><span>{platforms.find(p => p.id === result.split(':')[0])?.name || result.split(':')[0]}</span><b>{completed === 'scheduled' ? 'Scheduled' : 'Published'}</b></div>)}</div>
          <div className="cp-actions"><button className="button button-primary" onClick={() => { setCompleted(false); setPublishResults([]); setPublishMessage(''); setPublishedUrl(''); setPublishMode('now'); setScheduleTime(''); goToStep(0); }}>Create another post <Plus size={16}/></button><button className="button button-quiet" onClick={() => setPage('history')}>View history</button></div>
          {publishedUrl && <a className="cp-link" href={publishedUrl} target="_blank" rel="noreferrer">Open published video <ArrowRight size={14}/></a>}
        </section> : <>
        {step === 0 && <section className="cp-section">
          <h2 ref={stepHeading} tabIndex={-1}>Choose your video</h2><p>Start with the original video. You can adjust the format if needed.</p>
          <input id="post-video-input" className="cp-file-input" type="file" accept="video/*" onChange={onFile} disabled={!draftReady || busy}/>
          {file ? <div className="cp-file-row"><span className="cp-file-icon"><FileVideo2 size={24}/></span><div><b title={file.name}>{file.name}</b><small>{(file.size / 1024 / 1024).toFixed(1)} MB{videoInfo ? ' · ' + videoInfo.width + ' × ' + videoInfo.height + ' · ' + formatVideoDuration(videoInfo.duration) : ''}</small></div><label className={'cp-replace' + (busy ? ' disabled' : '')} htmlFor="post-video-input"><Upload size={15}/> Replace</label></div> : <div className="cp-upload"><CloudUpload size={32}/><h3>Upload a video</h3><p>MP4, MOV and other supported video files</p><label className="button button-primary" htmlFor="post-video-input">Browse files <Upload size={15}/></label></div>}
          {videoInfo && <div className="cp-format"><Film size={18}/><div><b>{videoInfo.orientation === 'landscape' || videoInfo.duration > 180 ? 'Regular YouTube video recommended' : 'YouTube Shorts eligible'}</b><small>{videoInfo.orientation === 'portrait' ? 'Vertical video detected for Reels.' : 'Consider a vertical copy for Reels.'} YouTube makes the final Shorts classification.</small></div></div>}
          {videoInfo && <details className="cp-disclosure"><summary><SlidersHorizontal size={17}/> Adapt video <span>Optional</span><ChevronDown size={16}/></summary><div className="cp-disclosure-body"><p>Create a separate 9:16 publishing copy. The original stays saved.</p>
<label className="field-label">Vertical layout
            <select value={adaptMode} onChange={e => { const nextMode = e.target.value; setAdaptMode(nextMode); if (nextMode === 'rotate' && rotation === 0) setRotation(90); setProcessedFile(null); setUploadedMediaId(''); }} disabled={processingVideo}>
              <option value="original">Original video</option>
              <option value="fit">Fit — show the whole video</option>
              <option value="fill">Fill / crop — fill the vertical frame</option>
              <option value="blur">Blur background — keep the whole video</option>
              <option value="rotate">Rotate — correct sideways footage</option>
            </select>
          </label>
          <label className="field-label">Rotation
            <select value={rotation} onChange={e => { setRotation(Number(e.target.value)); setProcessedFile(null); setUploadedMediaId(''); }} disabled={processingVideo}>
              <option value={0}>No rotation</option><option value={90}>Rotate 90° clockwise</option><option value={180}>Rotate 180°</option><option value={270}>Rotate 90° counter-clockwise</option>
            </select>
          </label>
          <div className="cp-actions">
            <button className="button button-primary" type="button" onClick={prepareAdaptedVideo} disabled={processingVideo || (adaptMode === 'original' && rotation === 0)}>
              {processingVideo ? 'Rendering video…' : processedFile ? 'Render again' : 'Create adapted copy'}
            </button>
            <button className="button button-quiet" type="button" onClick={resetVideoAdaptation} disabled={processingVideo}>Reset</button>
          </div>
          {processedFile && <div className="cp-notice"><ShieldCheck size={15}/><span>Adapted copy ready ({(processedFile.size / 1024 / 1024).toFixed(1)} MB). Publishing uses this copy; the original remains saved.</span></div>}

          </div></details>}
        </section>}
        {step === 1 && <section className="cp-section">
          <h2 ref={stepHeading} tabIndex={-1}>Where are you publishing?</h2><p>Choose the connected channels for this post.</p>
          <div className="cp-destinations" role="group" aria-label="Publishing destinations">{platforms.map(p => { const account = connected(p.id); return <div className={'cp-destination' + (selected.includes(p.id) ? ' selected' : '')} key={p.id}><label><span className={'cp-platform-icon '+p.tone}><p.icon size={21}/></span><span className="cp-dest-copy"><b>{p.name}</b><small>{p.detail} · {accountsLoading ? 'Checking connection…' : account ? 'Connected' + (account.display_name || account.username ? ' · ' + (account.display_name || account.username) : '') : 'Not connected'}</small></span><input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} disabled={busy}/></label></div>; })}</div>
          <div className="cp-destination-footer"><span>{selected.length} selected</span><button type="button" className="cp-link" onClick={() => setPage('accounts')}>Manage channels <ArrowRight size={15}/></button></div>
          {!accountsLoading && selected.length > 0 && !allConnected && <p className="cp-warning" role="status">Connect or deselect unavailable channels to continue.</p>}
        </section>}
        {step === 2 && <section className="cp-section">
          <h2 ref={stepHeading} tabIndex={-1}>Write your content</h2><p>Write captions yourself or generate a version for each platform.</p>
          <div className="cp-ai"><div className="cp-ai-heading"><Sparkles size={20}/><div><b>Generate with AI</b><small>Tailor your video to each platform.</small></div><button className="button button-primary" type="button" onClick={generateWithGemini} disabled={aiGenerating || (!voiceDescription.trim() && (!file || !analyseVideoWithGemini))}>{aiGenerating ? 'Generating…' : 'Generate'} <WandSparkles size={15}/></button></div>
            <label className="cp-check"><input type="checkbox" checked={analyseVideoWithGemini} onChange={e => setAnalyseVideoWithGemini(e.target.checked)} disabled={aiGenerating}/> Analyse video and audio with Gemini</label>
            <details className="cp-disclosure cp-ai-details"><summary>AI instructions <span>Optional</span><ChevronDown size={16}/></summary><div className="cp-disclosure-body">
              <label className="field-label">What should AI know?<textarea rows="3" value={voiceDescription} onChange={e => setVoiceDescription(e.target.value)} placeholder="Describe the context, message or product."/></label>
              <label className="field-label">Target audience<input value={targetAudience} onChange={e => setTargetAudience(e.target.value)} placeholder="e.g. beginner creators, students"/></label>
              <label className="field-label">Writing style<select value={writingTone} onChange={e => setWritingTone(e.target.value)}><option value="natural">Natural and conversational</option><option value="energetic">Energetic and engaging</option><option value="professional">Professional and informative</option><option value="playful">Playful and witty</option><option value="educational">Educational and clear</option></select></label>
            </div></details>
            <small className="cp-note">With video analysis enabled, your video is sent to Google Gemini; Google's free-tier data-use terms apply. Hashtags are suggested, not verified trends. When unavailable, a text-only fallback may use your notes.</small>
            {aiMessage && <div className="cp-notice" role="status">{aiMessage}</div>}
            {aiResults && <p className="cp-note">{aiProvider === 'cloudflare-workers-ai' ? 'Text-only generation: video was not analysed. ' : ''}{aiResults.video_summary}</p>}
          </div>
          <div className="cp-tabs" role="group" aria-label="Edit platform content">{availableTabs.map(p => <button type="button" key={p.id} className={contentTab === p.id ? 'active' : ''} aria-pressed={contentTab === p.id} onClick={() => setActiveContentTab(p.id)}><p.icon size={16}/>{p.name}</button>)}</div>
          <div className="cp-editor">
            {contentTab === 'youtube' ? <><label className="field-label">Video title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Write a searchable YouTube title"/></label><label className="field-label">Description and hashtags<textarea rows="7" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Write a description…"/></label><small className="cp-note">Search tags: {youtubeTags.join(', ') || 'No extra tags generated'}</small></> : contentTab === 'instagram' ? <label className="field-label">Reel caption<textarea rows="7" value={instagramCaption} onChange={e => setInstagramCaption(e.target.value)} placeholder="Write a caption and hashtags…"/></label> : <label className="field-label">Post caption<textarea rows="7" value={facebookCaption} onChange={e => setFacebookCaption(e.target.value)} placeholder="Write a caption and hashtags…"/></label>}
            <div className="cp-editor-footer"><small>{previewCaption.length} characters</small>{aiResults && <button className="cp-link" type="button" onClick={() => applyAiVersion(contentTab)}>Reapply generated version</button>}</div>
          </div>
        </section>}
        {step === 3 && <section className="cp-section">
          <h2 ref={stepHeading} tabIndex={-1}>Review & publish</h2><p>Check your video, destinations and publishing settings before posting.</p>
          <div className="cp-review-video"><FileVideo2 size={20}/><div><b>{(processedFile || file)?.name || 'No video selected'}</b><small>{processedFile ? 'Adapted copy' : 'Original video'} · {selectedSummary}</small></div><button className="cp-link" disabled={busy || publishResults.length > 0} onClick={() => goToStep(0)}>Edit video</button></div>
          <div className="cp-review-list">{availableTabs.map(p => <details className="cp-disclosure" key={p.id}><summary><p.icon size={20}/><span className="cp-review-name">{p.name}<small>{p.id === 'youtube' ? privacyStatus + (youtubeMadeForKids ? ' · Made for kids' : ' · Not made for kids') : p.id === 'instagram' ? 'Reel · ' + (instagramShareToFeed ? 'Share to feed' : 'Reels only') : 'Page Reel'}</small></span><span className="cp-review-edit">Settings</span><ChevronDown size={16}/></summary><div className="cp-disclosure-body">
          {p.id === 'youtube' ? <><label className="field-label">Visibility<select value={privacyStatus} onChange={e => setPrivacyStatus(e.target.value)} disabled={busy}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label><label className="cp-check"><input type="checkbox" checked={youtubeMadeForKids} onChange={e => setYoutubeMadeForKids(e.target.checked)} disabled={busy}/> Made for kids</label><label className="field-label">Realistic altered or synthetic content<select value={youtubeSyntheticMedia} onChange={e => setYoutubeSyntheticMedia(e.target.value)} disabled={busy}><option value="ask">Ask me when relevant</option><option value="yes">Yes</option><option value="no">No</option></select></label><label className="cp-check"><input type="checkbox" checked={youtubePaidPromotion} onChange={e => setYoutubePaidPromotion(e.target.checked)} disabled={busy}/> Includes paid promotion</label></> : p.id === 'instagram' ? <><label className="cp-check"><input type="checkbox" checked={instagramShareToFeed} onChange={e => setInstagramShareToFeed(e.target.checked)} disabled={busy}/> Also share to feed</label><p>{selected.length === 1 && publishMode !== 'schedule' ? 'Choose Normal or Trial Reel when publishing.' : 'Normal Reel will be published.'}</p></> : <p>Publishes to your connected Facebook Page as a Reel.</p>}
          <div className="cp-review-caption"><b>{p.id === 'youtube' || p.id === 'facebook' ? title || 'Title from filename' : 'Caption'}</b><p>{(p.id === 'youtube' ? caption : p.id === 'instagram' ? instagramCaption : facebookCaption) || 'No caption added.'}</p><button type="button" className="cp-link" disabled={busy || publishResults.length > 0} onClick={() => { setActiveContentTab(p.id); goToStep(2); }}>Edit content <ArrowRight size={14}/></button></div></div></details>)}</div>
          <section className="cp-schedule" aria-label="Publishing time"><h3>Publishing time</h3><div className="cp-schedule-options" role="group" aria-label="Choose publishing time"><button type="button" className="button button-outline" aria-pressed={publishMode==='now'} disabled={busy||publishResults.length>0} onClick={()=>setPublishMode('now')}>Publish now</button><button type="button" className="button button-outline" aria-pressed={publishMode==='schedule'} disabled={busy||publishResults.length>0} onClick={()=>setPublishMode('schedule')}><Clock3 size={16}/> Schedule</button></div>{publishMode==='schedule'&&<><label className="field-label">Date and time<input type="datetime-local" value={scheduleTime} onChange={e=>setScheduleTime(e.target.value)} disabled={busy||publishResults.length>0}/></label><p className="cp-note">Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}. Schedule up to 30 days ahead. Processing or platform delays may affect the exact time. Instagram scheduling uses a standard Reel.</p></>}</section>
          <p className="cp-note">Settings apply to this post only. Each destination reports its own result.</p>
          {publishResults.length > 0 && <div className="cp-results" role="status">{publishResults.map(result => { const [id, ...status] = result.split(':'); const success = result.endsWith(': published'); return <div key={id} className={success ? 'success' : 'warning'}>{success ? <Check size={17}/> : <AlertCircle size={17}/>}<span>{platforms.find(p => p.id === id)?.name || id}</span><b>{status.join(':').trim()}</b></div>; })}{failedPlatforms.length > 0 && !publishResults.some(result => result.includes(': not confirmed')) && <button type="button" className="cp-link" onClick={() => { setSelected(failedPlatforms); setPublishResults([]); setPublishMessage('Only unsuccessful destinations are selected for retry.'); goToStep(1); }}>Select unsuccessful destinations for retry <ArrowRight size={14}/></button>}{publishResults.some(result => result.includes(': not confirmed')) && <><button type="button" className="cp-link" onClick={() => setPage('history')}>Check publishing history <ArrowRight size={14}/></button><button type="button" className="cp-link" onClick={() => { setSelected(failedPlatforms); setPublishResults([]); setPublishMessage('Only select destinations you have confirmed need a retry.'); goToStep(1); }}>Choose destinations after checking history</button></>}</div>}
          {publishedUrl && <a className="cp-link" href={publishedUrl} target="_blank" rel="noreferrer">Open published video <ArrowRight size={14}/></a>}
        </section>}
        {publishMessage && <div className="cp-notice" role="status">{publishMessage}</div>}
        <footer className="cp-footer"><button className="button button-quiet" type="button" onClick={() => goToStep(step - 1)} disabled={busy || step === 0 || publishResults.length > 0}>Back</button><span>Step {step + 1} of {steps.length}</span>{step < 3 ? <button className="button button-primary" type="button" disabled={!canAdvance} onClick={() => goToStep(step + 1)}>Continue <ArrowRight size={17}/></button> : <button className="button button-primary" type="button" onClick={requestPublish} disabled={busy || !file || !allConnected || accountsLoading || publishResults.length > 0}>{publishing ? (publishMode==='schedule'?'Scheduling…':'Publishing…') : (publishMode==='schedule'?'Schedule for ':'Publish to ') + selected.length + ' channel' + (selected.length === 1 ? '' : 's')} <ArrowRight size={17}/></button>}</footer>
        </>}
      </div>
      {!completed && <aside className="cp-preview" aria-label="Video and post preview"><div className="cp-preview-heading"><h3>{step === 0 ? 'Video preview' : 'Post preview'}</h3>{step > 0 && previewPlatform && <span><previewPlatform.icon size={15}/>{previewPlatform.name}</span>}</div>
        <div className="cp-preview-media">{previewSource ? <video key={previewSource} src={previewSource} controls playsInline preload="metadata"/> : <div className="cp-preview-empty"><Film size={30}/><span>Your video will appear here</span></div>}</div>
        {step > 0 && <div className="cp-preview-copy">{(contentTab === 'youtube' || contentTab === 'facebook') && title && <b>{title}</b>}<p>{previewCaption || 'Your caption will appear here.'}</p>{availableTabs.length > 1 && <div className="cp-preview-tabs" role="group" aria-label="Preview platform">{availableTabs.map(p => <button type="button" key={p.id} aria-pressed={contentTab === p.id} onClick={() => setActiveContentTab(p.id)} title={p.name}><p.icon size={16}/>{p.name}</button>)}</div>}</div>}
        {step === 0 && file && <p className="cp-note">{processedFile ? 'Adapted publishing copy' : 'Original video'}</p>}
      </aside>}
    </div>
    {showInstagramReelPrompt && <div className="publish-choice-backdrop" role="presentation">
      <section className="publish-choice-modal" role="dialog" aria-modal="true" aria-labelledby="instagram-reel-choice-title">
        <button type="button" className="publish-choice-close" onClick={() => setShowInstagramReelPrompt(false)} aria-label="Close"><X size={18}/></button>
        <span className="eyebrow"><Instagram size={13}/> INSTAGRAM PUBLISHING</span>
        <h3 id="instagram-reel-choice-title">How should this Reel be published?</h3>
        <p>Choose the format for this publish. You'll be asked again next time.</p>
        <div className="publish-choice-options">
          <button type="button" className="publish-choice-option" disabled={publishing} onClick={() => { setShowInstagramReelPrompt(false); publishSelectedChannels('normal'); }}>
            <span><b>Normal Reel</b><small>Publish as a regular Instagram Reel.</small></span><ArrowRight size={17}/>
          </button>
          <button type="button" className="publish-choice-option trial-choice" disabled={publishing} onClick={() => { setShowInstagramReelPrompt(false); publishSelectedChannels('trial'); }}>
            <span><b>Trial Reel</b><small>Share as a Trial Reel with eligible non-followers first.</small></span><ArrowRight size={17}/>
          </button>
        </div>
        <button type="button" className="text-button publish-choice-cancel" onClick={() => setShowInstagramReelPrompt(false)}>Cancel</button>
      </section>
    </div>}
  </div>;
}

function Accounts({ setPage, focusPlatform, user }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState('');
  const [message, setMessage] = useState('');
  const [channelChoice, setChannelChoice] = useState(null);
  const [metaBinding, setMetaBinding] = useState(null);
  const [instagramMethods, setInstagramMethods] = useState({unified:false,standalone:false,facebook_linked:false});
  const [instagramMethodOpen, setInstagramMethodOpen] = useState(false);
  const [channelDefaults, setChannelDefaults] = useState(DEFAULT_PUBLISHING_SETTINGS);
  const [loadingChannelDefaults, setLoadingChannelDefaults] = useState(true);
  const [savingChannelDefaults, setSavingChannelDefaults] = useState(false);
  const [channelSettingsMessage, setChannelSettingsMessage] = useState('');
  const apiBase = import.meta.env.VITE_API_URL || 'https://postflow-api.bhavya-studio.workers.dev';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase.from('publishing_preferences').select('defaults').eq('user_id', user.id).maybeSingle();
        if (error) throw error;
        if (active && data?.defaults) setChannelDefaults({ ...DEFAULT_PUBLISHING_SETTINGS, ...data.defaults });
      } catch (error) {
        if (active) setChannelSettingsMessage('Could not load saved channel settings. Please try again.');
      } finally { if (active) setLoadingChannelDefaults(false); }
    })();
    return () => { active = false; };
  }, [user?.id]);

  const updateChannelDefault = (key, value) => setChannelDefaults(current => ({ ...current, [key]: value }));
  const saveChannelDefaults = async () => {
    setSavingChannelDefaults(true); setChannelSettingsMessage('');
    try {
      const { error } = await supabase.from('publishing_preferences').upsert({ user_id: user.id, defaults: channelDefaults }, { onConflict: 'user_id' });
      if (error) throw error;
      setChannelSettingsMessage('Channel settings saved. They will be used for new posts.');
    } catch (error) {
      setChannelSettingsMessage(error.message || 'Could not save channel settings.');
    } finally { setSavingChannelDefaults(false); }
  };
  const connectionMessages = {
    youtube_refresh_required:'Google did not grant offline YouTube access. Reconnect with the same ApnaFlow Google account and approve the requested access.',
    identity_verification_required:'Sign in again with your verified Google account to connect a channel.',
    youtube_google_account_mismatch:'Use the same Google account you use to sign in to ApnaFlow. Your existing YouTube connection was not changed.',
    meta_account_locked:'This authorization is locked to a different verified login or Instagram channel. Reconnect the original account, or contact support for a verified transfer.',
    instagram_standalone_unavailable:'The older Instagram Login API is not configured for this app.',
    instagram_unified_unavailable:'Meta Unified Login is not configured. Your saved channel has not changed.',
    instagram_unified_provider_error:'Meta could not complete Unified Login. Check the app testing permissions, then retry the same professional profile. Your saved channel has not changed.',
    instagram_unified_business_missing:'Meta did not return a verified business portfolio. Select the portfolio that owns your professional Instagram account. Your saved channel has not changed.',
    instagram_unified_no_assets:'Meta did not share an Instagram profile with ApnaFlow. Select your professional Instagram profile in the owning business portfolio and grant publishing access. Your saved channel has not changed.',
    instagram_select_one_asset:'Select only one Instagram professional account in the Meta authorization dialog, then reconnect.',
    instagram_standalone_error:'Instagram authorization could not be verified. Please reconnect the same professional account.',
    meta_account_already_claimed:'This Meta login is already associated with another ApnaFlow account.',
    meta_user_login_not_configured:'The shared Meta login is not configured for testing yet.',
    meta_identity_unverified:'Meta did not provide a verifiable authorization. No connection was changed.',
    meta_permissions_missing:'Grant the required permissions for the selected channel and try again.',
    meta_business_permission_missing:'Meta did not return any Pages. If your Page belongs to a business portfolio, allow business asset access when reconnecting. ApnaFlow uses this permission to discover eligible channels.',
    meta_state_error:'The Meta authorization expired or could not be verified. Please connect again.',
    meta_connection_error:'Could not verify your Meta connection. Please try again.',
    meta_too_many_assets:'There are too many eligible assets to list. Limit the assets authorized in Meta and reconnect.',

    channel_slot_locked: 'This workspace already has a verified channel for this platform. Reconnect the original account. Contact support for a verified ownership transfer.',
    channel_already_claimed: 'This channel is associated with another ApnaFlow account. Contact support if you need to transfer ownership.',
    channel_has_pending_jobs: 'Wait for the active publishing jobs to finish before changing channels.',
    channel_not_found: 'This channel is no longer connected.',
    choice_expired: 'The channel selection expired. Connect the platform again.',
    invalid_choice: 'Choose an account from the authorized channel list.',
    access_rules_unavailable: 'Channel settings are temporarily unavailable. Please try again.',
    subscription_required: 'An active ApnaFlow subscription is required.',
    instagram_connected: 'Your Instagram Professional account is connected.',
    instagram_denied: 'Instagram authorization was cancelled.',
    instagram_no_accounts: 'Meta did not return an eligible Instagram profile with publishing access. Your saved channel has not been replaced. Reconnect the original professional profile using Meta Unified Login; a Facebook-linked authorization requires a Page that exposes that profile.',
    instagram_state_error: 'The Instagram connection request expired or could not be verified. Please try again.',
    instagram_setup_error: 'The server is missing an Instagram OAuth configuration value. Contact the workspace administrator.',
    instagram_token_error: 'Meta could not complete Instagram authorization. Check the app credentials and try again.',
    instagram_account_lookup_error: 'Meta authorized the login, but PostCircuit could not find an Instagram account assigned to it.',
    instagram_account_save_error: 'Your Instagram account was found, but PostCircuit could not save its account record.',
    instagram_credentials_save_error: 'Your Instagram account record was created, but PostCircuit could not securely store its access token.',
    instagram_error: 'Something went wrong while connecting Instagram. Please try again.',
    facebook_connected: 'Your Facebook Page is connected successfully.',
    facebook_denied: 'Facebook authorization was cancelled.',
    facebook_no_pages: 'Your Facebook login was authorized, but no eligible Pages were returned. You can still use Facebook normally on your personal profile; PostCircuit currently supports automatic publishing to Pages you manage, not personal profiles.',
    facebook_no_publishable_pages: 'Meta did not return an authorized Facebook Page with publishing access. Select a Page you manage using your existing Meta login and try again.',
    facebook_state_error: 'The Facebook connection request expired or could not be verified. Please try again.',
    facebook_token_error: 'Meta could not complete Facebook authorization. Please try again.',
    facebook_error: 'Facebook authorization succeeded, but PostCircuit could not finish saving the Page connection. Please reconnect; if it repeats, check the Worker logs.',
    youtube_connected: 'Your YouTube channel is connected.',
    youtube_denied: 'Google authorization was cancelled.',
    youtube_no_channel: 'No YouTube channel was found on the selected Google account. Create or select a YouTube channel and try again.',
    youtube_state_error: 'The connection request expired or could not be verified. Please try again.',
    youtube_setup_error: 'The server is missing an OAuth configuration value. Contact the workspace administrator.',
    youtube_token_error: 'Google could not complete authorization. Please try again.',
    youtube_save_error: 'Your channel was found, but PostCircuit could not securely save the connection.',
    youtube_account_save_error: 'Your YouTube channel was found, but Supabase could not save the channel record. Please check the database table and permissions.',
    youtube_credentials_save_error: 'Your YouTube channel record was saved, but Supabase could not securely store its tokens. The database function or permissions need attention.',
    youtube_error: 'Something went wrong while connecting YouTube. Please try again.',
  };

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('connection');
    if (result) {
      if (!result.startsWith('select_channel:')) setMessage(connectionMessages[result] || 'The connection flow returned an unknown result.');
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('connection');
      cleanUrl.searchParams.delete('page');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        const token = data.session?.access_token;
        if (!token) return;
        const response = await fetch(apiBase + '/api/accounts', {
          headers: { Authorization: 'Bearer ' + token },
        });
        const resultData = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error('Could not load connected channels. Check the API configuration and try again.');
        if (active) { setAccounts(resultData.accounts || []); setMetaBinding(resultData.meta_binding || null); setInstagramMethods(resultData.instagram_authorization_methods || {unified:resultData.instagram_standalone_available === true,standalone:false,facebook_linked:true}); }
        if (result?.startsWith('select_channel:')) {
          const id = result.slice('select_channel:'.length);
          const choiceResponse = await fetch(apiBase + '/api/channel-choices/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + token } });
          const choice = await choiceResponse.json().catch(() => ({}));
          if (!choiceResponse.ok) throw new Error(connectionMessages[choice.error] || 'Could not load authorized channels. Connect again.');
          if (active) setChannelChoice({ ...choice, id });
        }
      } catch (error) {
        if (active && result?.startsWith('select_channel:')) setMessage(error.message || 'Could not load channel choices.');
        // Preserve the more useful OAuth callback result when the account-list request also fails.
        if (active && !result) setMessage('Could not load connected channels. You can still try connecting YouTube.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);


  const changeChannel = async (account, providerId) => {
    setMessage('');
    setConnecting('changing');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Your session expired. Sign in again.');
      const headers = { Authorization: 'Bearer ' + token };
      if (account) {
        const response = await fetch(apiBase + '/api/accounts/' + encodeURIComponent(account.id), { method: 'DELETE', headers });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(connectionMessages[result.error] || 'Could not disconnect this channel.');
        setAccounts(current => current.map(item => item.id === account.id ? {...item,status:'revoked'} : item));
        setMessage('Channel disconnected. Its slot stays reserved; reconnect the same channel when you are ready.');
      } else if (channelChoice) {
        const response = await fetch(apiBase + '/api/channel-choices/' + encodeURIComponent(channelChoice.id), { method:'POST', headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({provider_account_id:providerId}) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(connectionMessages[result.error] || 'Could not connect this channel.');
        setChannelChoice(null);
        const list = await fetch(apiBase + '/api/accounts', { headers });
        if (!list.ok) throw new Error('Channel connected. Refresh this page to see it.');
        const payload = await list.json();
        setAccounts(payload.accounts || []); setMetaBinding(payload.meta_binding || null); setInstagramMethods(payload.instagram_authorization_methods || {unified:payload.instagram_standalone_available === true,standalone:false,facebook_linked:true});
        setMessage('Your selected channel is connected.');
      }
    } catch (error) { setMessage(error.message); }
    finally { setConnecting(''); }
  };

  const connectInstagram = async (method) => {
    setInstagramMethodOpen(false);
    setMessage('');
    setConnecting('instagram');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      const routes = {unified:'/oauth/instagram-unified/start', standalone:'/oauth/instagram-standalone/start', facebook_linked:'/oauth/instagram/start'};
      if (!routes[method] || !instagramMethods[method]) throw new Error('This Instagram authorization method is not configured.');
      const response = await fetch(apiBase + routes[method], {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: 'Bearer ' + data.session.access_token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.authorization_url) {
        if (result.error === 'meta_user_login_not_configured' || result.error === 'instagram_oauth_not_configured') throw new Error('The shared Meta user login is not configured on the server yet.');
        if (result.error === 'unauthorized') throw new Error('Your session expired. Sign in again.');
        throw new Error(connectionMessages[result.error] || 'Could not start the secure Instagram connection flow.');
      }
      window.location.assign(result.authorization_url);
    } catch (error) {
      setMessage(error.message || 'Could not connect Instagram.');
      setConnecting('');
    }
  };

  const connectFacebook = async () => {
    setMessage(''); setConnecting('facebook');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      const response = await fetch(apiBase + '/oauth/facebook/start', { method: 'POST', credentials: 'include', headers: { Authorization: 'Bearer ' + data.session.access_token } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.authorization_url) {
        if (result.error === 'meta_user_login_not_configured' || result.error === 'facebook_oauth_not_configured') throw new Error('The shared Meta user login is not configured on the server yet.');
        if (result.error === 'unauthorized') throw new Error('Your session expired. Sign in again.');
        throw new Error('Could not start the secure Facebook connection flow.');
      }
      window.location.assign(result.authorization_url);
    } catch (error) { setMessage(error.message || 'Could not connect Facebook.'); setConnecting(''); }
  };
  const connectYouTube = async () => {
    setMessage('');
    setConnecting('youtube');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      const response = await fetch(apiBase + '/oauth/youtube/start', {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: 'Bearer ' + data.session.access_token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.authorization_url) {
        if (result.error === 'oauth_not_configured') throw new Error('YouTube publishing is not configured on the server yet.');
        if (result.error === 'unauthorized') throw new Error('Your session expired. Sign in again.');
        throw new Error('Could not start the secure Google connection flow.');
      }
      window.location.assign(result.authorization_url);
    } catch (error) {
      setMessage(error.message || 'Could not connect YouTube.');
      setConnecting('');
    }
  };

  const reservedInstagram = accounts.find(account => account.platform === 'instagram' && account.identity_verified_at);
  const instagramUsesUnified = reservedInstagram?.scopes?.includes('apnaflow:instagram_unified') === true;
  const instagramUsesStandalone = reservedInstagram?.scopes?.includes('instagram_business_content_publish') === true;
  // A previously independently bound Instagram may not be switched into a
  // personal Facebook binding. Default to the supported unified route for
  // new/legacy Facebook-linked slots while preserving the verified asset ID.
  const eligibleInstagramMethods = instagramUsesStandalone
    ? ['standalone'].filter(method => instagramMethods[method])
    : instagramUsesUnified || metaBinding?.instagram_bound === true
      ? ['unified'].filter(method => instagramMethods[method])
      : ['unified','facebook_linked','standalone'].filter(method => instagramMethods[method]);
  const canChooseInstagramMethod = eligibleInstagramMethods.length > 1;
  const requestInstagramConnection = () => {
    if (canChooseInstagramMethod) setInstagramMethodOpen(true);
    else if (eligibleInstagramMethods.length === 1) connectInstagram(eligibleInstagramMethods[0]);
    else setMessage(connectionMessages[instagramUsesStandalone ? 'instagram_standalone_unavailable' : 'instagram_unified_unavailable']);
  };
  const focusedChannel = platforms.find(platform => platform.id === focusPlatform);
  return <div className={'page-content' + (focusedChannel ? ' channel-settings-page' : '')}><div className="page-intro"><div>{!focusedChannel && <span className="eyebrow">CHANNEL CONNECTIONS</span>}<h1>{focusedChannel ? focusedChannel.name + ' settings' : 'Your channels'}{!focusedChannel && <span className="accent-dot">.</span>}</h1><p>{focusedChannel ? 'Manage your connection and publishing preferences.' : metaBinding ? 'One Instagram account, one Facebook Page and one YouTube channel per workspace. Reconnect the same verified channel whenever access needs renewal.' : 'Connect each platform with your own account. Nothing is shared between workspaces.'}</p></div></div>
    {message && <div className="inline-notice wide-notice" role="status"><ShieldCheck size={16}/><span>{message}</span></div>}
    {metaBinding && <div className="inline-notice wide-notice"><ShieldCheck size={16}/><span>{metaBinding.facebook_bound ? 'Facebook login: '+(metaBinding.facebook_name || 'verified')+'. ' : 'Facebook is optional. '}{metaBinding.instagram_bound ? 'Instagram authorization: '+(metaBinding.instagram_name || 'verified')+'. Reconnect the same Instagram account. ' : 'Meta Unified Login supports eligible Instagram professional accounts without a Facebook Page. '}Each verified channel is reserved to this workspace. Reconnect the same channel or contact support for a verified transfer.</span></div>}
    {channelChoice && <section className="panel account-card"><h3>Choose one {channelChoice.platform} channel</h3><p>{channelChoice.platform === 'youtube' ? 'Select a channel associated with the Google account you used to sign in to ApnaFlow.' : (channelChoice.login_name ? 'Authorized login: '+channelChoice.login_name+'. ' : '') + (channelChoice.meta_bound ? 'Select an asset from your verified authorization.' : 'Confirming a channel binds its verified authorization to your ApnaFlow account. Cancel if this is not the correct account.') } Only one verified channel can occupy each platform slot. If you already connected a channel, only that same channel can be reconnected.</p>{!(channelChoice.candidates || []).length && <p>No eligible channel matches your reserved slot. Cancel and reconnect the original channel.</p>}{(channelChoice.candidates || []).map(candidate => <button type="button" className="button button-outline full-button" key={candidate.id} onClick={() => changeChannel(null,candidate.id)} disabled={!!connecting}>{candidate.name || candidate.username || candidate.id}<ArrowRight size={14}/></button>)}<button className="button button-outline" onClick={() => setChannelChoice(null)} disabled={!!connecting}>Cancel</button></section>}
    <div className="account-grid">{platforms.filter(p => !focusPlatform || p.id === focusPlatform).map(p => {
      const linked = accounts.find(account => account.platform === p.id && account.identity_verified_at) || accounts.find(account => account.platform === p.id && account.status !== 'revoked');
      const connected = linked?.status === 'connected' ? linked : null;
      return <section className="panel account-card" key={p.id}><div className="account-card-top"><span className={`platform-icon large ${p.tone}`}><p.icon size={20}/></span><span className={connected ? 'connected-label' : 'not-connected'}><i/> {focusedChannel ? (loading ? 'Checking connection…' : connected ? 'Connected' : linked ? 'Reconnect required' : 'Not connected') : connected ? 'CONNECTED' : linked ? 'RECONNECT REQUIRED' : 'NOT CONNECTED'}</span></div><h3>{p.name}</h3><p>{p.id === 'instagram' ? 'Publish Reels from an eligible Instagram Professional account.' : p.id === 'youtube' ? 'Publish videos and Shorts to your connected YouTube channel.' : 'Sign in with your personal Facebook account. Automatic publishing is available for Pages you manage; personal-profile publishing is not supported by Meta’s current API.'}</p>
        {linked?.identity_verified_at || connected ? <div className="account-requirement"><b>{linked.display_name || 'Reserved channel'}</b>{linked.username ? <span> · {linked.username}</span> : null}{!connected && <span> · Reserved to this workspace</span>}</div> : <div className="account-requirement">{p.id === 'instagram' ? 'Professional account required' : p.id === 'youtube' ? (metaBinding ? 'Same Google account as ApnaFlow' : 'Google account authorization') : (metaBinding ? 'Authorized Meta login · Page required' : 'Personal login allowed · Page required to publish')}</div>}
        {p.id === 'youtube' ? <button className="button button-outline full-button" onClick={connectYouTube} disabled={!!connecting}>{connecting === 'youtube' ? 'Opening Google…' : linked ? 'Reconnect YouTube' : 'Connect YouTube'} <ArrowRight size={14}/></button> : p.id === 'instagram' ? <button className="button button-outline full-button" onClick={requestInstagramConnection} disabled={loading || !!connecting}>{(connecting === 'instagram' || connecting === 'instagram-standalone') ? 'Opening Instagram…' : linked ? 'Reconnect Instagram' : 'Connect Instagram'} <ArrowRight size={14}/></button> : <button className="button button-outline full-button" onClick={connectFacebook} disabled={!!connecting}>{connecting === "facebook" ? "Opening Facebook…" : linked ? "Reconnect Facebook" : "Connect Facebook"} <ArrowRight size={14}/></button>}
        {p.id === 'instagram' && instagramMethodOpen && canChooseInstagramMethod && <div className="account-requirement" role="group" aria-label="Instagram authorization method"><b>{reservedInstagram ? 'Reconnect the same Instagram account' : 'Choose Instagram authorization'}</b><p>{reservedInstagram ? 'Authorize @'+(reservedInstagram.username || 'your reserved profile')+'. No additional account can be added.' : 'Authorize your professional Instagram profile.'}</p>{eligibleInstagramMethods.includes('unified') && <><button type="button" className="button button-outline full-button" disabled={!!connecting} onClick={() => connectInstagram('unified')}>Continue with Meta <ArrowRight size={14}/></button><p>Recommended. Choose Instagram or Facebook in Meta’s login screen. No Facebook Page required; select the business portfolio that owns your profile.</p></>}{eligibleInstagramMethods.includes('facebook_linked') && <><button type="button" className="button button-outline full-button" disabled={!!connecting} onClick={() => connectInstagram('facebook_linked')}>Use Facebook-linked Instagram <ArrowRight size={14}/></button><p>Alternative for a professional Instagram profile linked to a Facebook Page you manage.</p></>}{eligibleInstagramMethods.includes('standalone') && <button type="button" className="button button-outline full-button" disabled={!!connecting} onClick={() => connectInstagram('standalone')}>Use older Instagram Login API <ArrowRight size={14}/></button>}<button type="button" className="text-button" onClick={() => setInstagramMethodOpen(false)}>Cancel</button></div>}
        {metaBinding && linked && linked.status !== 'revoked' && <button type="button" className="button button-outline full-button" disabled={!!connecting} onClick={() => {if (window.confirm('Disconnect this channel? Only this same channel can be reconnected. Publishing and trial history will be kept. Scheduled posts may fail if access is not restored.')) changeChannel(linked);}}>Disconnect {p.name}</button>}
      </section>;
    })}</div>
    {loading && !focusedChannel && <div className="inline-notice wide-notice">Checking your connected channels…</div>}
    {focusPlatform && <section className="panel publishing-defaults-card channel-settings-card">
      <div className="panel-heading"><div><h2>{focusPlatform === 'facebook' ? 'Publishing destination' : 'Publishing defaults'}</h2><p>{focusPlatform === 'facebook' ? 'Choose your destination when creating a post.' : 'These defaults apply to new posts. Override them when preparing an individual post.'}</p></div></div>
      {loadingChannelDefaults ? <p className="settings-help-copy">Loading your saved preferences…</p> : <>
        {focusPlatform === 'youtube' && <div className="publishing-default-platform channel-settings-fields">
          <label className="field-label">Default visibility<select value={channelDefaults.youtube_visibility} onChange={e => updateChannelDefault('youtube_visibility', e.target.value)}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label>
          <label className="settings-toggle"><span>Made for kids</span><input type="checkbox" checked={channelDefaults.youtube_made_for_kids} onChange={e => updateChannelDefault('youtube_made_for_kids', e.target.checked)}/></label>
          <label className="field-label">Realistic altered or synthetic content<select value={channelDefaults.youtube_synthetic_media_mode} onChange={e => updateChannelDefault('youtube_synthetic_media_mode', e.target.value)}><option value="ask">Ask me when relevant</option><option value="yes">Yes</option><option value="no">No</option></select></label>
          <label className="settings-toggle"><span>Includes paid promotion</span><input type="checkbox" checked={channelDefaults.youtube_paid_promotion} onChange={e => updateChannelDefault('youtube_paid_promotion', e.target.checked)}/></label>
        </div>}
        {focusPlatform === 'instagram' && <div className="publishing-default-platform channel-settings-fields">
          <label className="settings-toggle"><span>Share Reels to feed by default</span><input type="checkbox" checked={channelDefaults.instagram_share_to_feed} onChange={e => updateChannelDefault('instagram_share_to_feed', e.target.checked)}/></label>
          <p className="settings-help-copy">You'll choose Normal Reel or Trial Reel each time you publish to Instagram.</p>
        </div>}
        {focusPlatform === 'facebook' && <div className="publishing-default-platform channel-settings-fields">
          <p className="settings-help-copy">Choose the connected Facebook Page for each post in the composer. Page destinations are not saved as a single default.</p>
        </div>}
        {focusPlatform !== 'facebook' && <div className="publishing-defaults-actions"><span className="settings-help-copy">These preferences are saved to your account.</span><button className="button button-primary" onClick={saveChannelDefaults} disabled={savingChannelDefaults || !user?.id}>{savingChannelDefaults ? 'Saving…' : 'Save channel settings'}</button></div>}
      </>}
      {channelSettingsMessage && <div className="inline-notice publish-feedback" role="status">{channelSettingsMessage}</div>}
    </section>}
    <section className="panel account-help"><div>{!focusedChannel && <span className="eyebrow">BEFORE YOU CONNECT</span>}<h2>Keep your accounts in your control.</h2><p>{focusedChannel ? 'You authorize directly with ' + (focusPlatform === 'youtube' ? 'Google' : 'Meta') + ' and can revoke access later. We request permissions to publish and read basic channel details.' : 'PostCircuit requests the permissions needed to publish and read basic channel details. You authorize directly with Google and can revoke access later.'}</p></div><div className="security-points"><span><Check size={15}/> Separate account connections</span><span><Check size={15}/> Encrypted tokens on the server</span><span><Check size={15}/> {focusedChannel ? 'Your platform passwords are never shared' : 'Your platform passwords are never shared with PostCircuit'}</span></div></section>
  </div>;
}

function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (value < 1024) return value + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return size.toFixed(size >= 10 ? 1 : 2) + ' ' + units[unit];
}

function useApiSession() {
  const apiBase = import.meta.env.VITE_API_URL || 'https://postflow-api.bhavya-studio.workers.dev';
  const getHeaders = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
    return { Authorization: 'Bearer ' + data.session.access_token };
  };
  return { apiBase, getHeaders };
}

function MediaLibrary({ setPage, focusedItem }) {
  const { apiBase, getHeaders } = useApiSession();
  const [media, setMedia] = useState([]);
  const [storage, setStorage] = useState(null);
  const [retentionActive, setRetentionActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const headers = await getHeaders();
      const response = await fetch(apiBase + '/api/media', { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not load your media library.');
      setMedia(data.media || []);
      setStorage(data.storage || null);
      setRetentionActive(data.retention_enabled === true);
    } catch (err) { setError(err.message || 'Could not load your media library.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!loading && focusedItem) {
      const element = document.getElementById('media-result-' + focusedItem);
      if (element) { element.scrollIntoView({ block: 'center' }); element.focus({ preventScroll: true }); }
    }
  }, [loading, focusedItem, media]);
  const remove = async item => {
    if (!window.confirm('Remove "' + item.filename + '" from your PostCircuit media library? This action cannot be undone.')) return;
    setDeleting(item.id); setError('');
    try {
      const headers = await getHeaders();
      const response = await fetch(apiBase + '/api/media/' + encodeURIComponent(item.id), { method: 'DELETE', headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not delete this video.');
      await load();
    } catch (err) { setError(err.message || 'Could not delete this video.'); }
    finally { setDeleting(''); }
  };
  const hasStorage = validStorage(storage);
  const used = hasStorage ? storage.used_bytes : null;
  const limit = hasStorage ? storage.limit_bytes : null;
  const percent = hasStorage ? Math.min(100, used / limit * 100) : null;
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">PRIVATE VIDEO STORAGE</span><h1>Media library<span className="accent-dot">.</span></h1><p>Your uploaded videos, stored in your private PostCircuit R2 bucket.</p></div><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Upload video</button></div>
    <section className="panel media-storage-panel">
      <div className="media-storage-top"><div><span className="eyebrow">SHARED R2 STORAGE</span><h2>{hasStorage ? <>{formatBytes(used)} <small>of {formatBytes(limit)} used</small></> : loading ? 'Checking storage…' : 'Storage usage unavailable'}</h2><p>Storage is shared across ApnaFlow workspaces. Videos remain after publishing; delete them manually to free space. {retentionActive ? 'Cloud copies expire 30 days from upload.' : '30-day retention is not active yet.'}</p></div>{hasStorage && <div className="storage-usage-number">{percent.toFixed(1)}<small>% used</small></div>}</div>
      {hasStorage && <><div className="storage-meter-track" role="progressbar" aria-label="Shared storage used" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: percent + '%' }}/></div>
      <div className="storage-meter-labels"><span>{typeof storage.object_count === 'number' ? storage.object_count + ' objects in bucket' : 'Shared bucket usage'}</span><b>{formatBytes(Math.max(0, limit - used))} available</b></div></>}
    </section>
    {error && <div className="inline-notice wide-notice" role="alert">{error}</div>}
    <div className="media-library-heading"><div><h2>Your videos</h2><p>{media.length} stored video{media.length === 1 ? '' : 's'} in your library</p></div><button className="button button-outline" onClick={load} disabled={loading}><Activity size={14}/> Refresh</button></div>
    {loading ? <section className="panel library-empty"><div className="loading-orbit"/><h3>Loading your R2 library…</h3><p>Checking your saved videos and bucket usage.</p></section> :
      media.length ? <div className="media-library-grid">{media.map(item => <article className="panel media-library-item" id={'media-result-' + item.id} tabIndex={-1} key={item.id}><div className="media-file-icon"><FileVideo2 size={23}/></div><div className="media-file-info"><h3 title={item.filename}>{item.filename}</h3><p>{formatBytes(item.size_bytes)} · {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Upload date unavailable'}</p><span className="media-ready-label"><i/> Stored in R2</span>{retentionActive && item.expires_at && <p>Expires {new Date(item.expires_at).toLocaleDateString()}</p>}</div><button className="icon-button media-delete" title="Remove from media library" aria-label={'Remove ' + item.filename + ' from media library'} onClick={() => remove(item)} disabled={deleting === item.id}>{deleting === item.id ? '…' : <X size={16}/>}</button></article>)}</div> :
      error ? <section className="panel library-empty"><div className="empty-graphic"><AlertCircle size={27}/></div><h3>Could not load your videos.</h3><p>Try refreshing the library.</p><button className="button button-outline" onClick={load}><RefreshCw size={15}/> Try again</button></section> :
      <section className="panel library-empty"><div className="empty-graphic"><Film size={27}/></div><h3>Your media library is empty.</h3><p>Upload a video from Create post. It will appear here once safely stored in R2.</p><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Upload your first video</button></section>}
  </div>;
}

function ScheduledPosts() {
  const {apiBase,getHeaders}=useApiSession();
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [pending,setPending]=useState('');
  const load=async()=>{
    setLoading(true); setError('');
    try { const res=await fetch(apiBase+'/api/scheduled-posts',{headers:await getHeaders()}); const data=await res.json(); if(!res.ok) throw Error(data.message||'Could not load scheduled posts.'); setRows(data.scheduled||[]); }
    catch(e){setError(e.message);} finally{setLoading(false);}
  };
  useEffect(()=>{load();},[]);
  const cancel=async id=>{
    setPending(id); setError('');
    try{const res=await fetch(apiBase+'/api/scheduled-posts/'+id,{method:'DELETE',headers:await getHeaders()});const data=await res.json();if(!res.ok)throw Error(data.message||'Could not cancel this post.');setRows(old=>old.map(row=>row.id===id?data.scheduled:row));}
    catch(e){setError(e.message);}finally{setPending('');}
  };
  const labels={scheduled:'Scheduled',dispatching:'Publishing',published:'Published',failed:'Failed',attention:'Needs review',cancelled:'Cancelled'};
  return <section className="panel history-post cp-scheduled-list"><div className="history-post-heading"><div><h3>Scheduled posts</h3><p>Upcoming posts and their individual outcomes.</p></div><button type="button" className="button button-outline" onClick={load} disabled={loading||!!pending}>Refresh</button></div>{error&&<p role="alert">{error}</p>}{loading?<p>Loading scheduled posts…</p>:rows.length===0?<p>No scheduled posts yet.</p>:<div className="history-platform-list">{rows.map(row=>{const Icon=platforms.find(p=>p.id===row.platform)?.icon||Clock3;return <div className="history-platform-row" key={row.id}><span className={'platform-icon '+row.platform}><Icon size={16}/></span><div className="history-platform-copy"><b>{row.label || 'Video post'}</b><span>{platforms.find(p=>p.id===row.platform)?.name||row.platform} · {new Date(row.scheduled_at).toLocaleString()}</span>{row.error_message&&<small>{row.error_message}</small>}</div><span className={'history-status status-'+row.status}>{labels[row.status]||row.status}</span>{row.status==='scheduled'&&<button className="text-button" type="button" disabled={!!pending} onClick={()=>cancel(row.id)}>Cancel</button>}{row.result_url&&<a className="text-button" href={row.result_url} target="_blank" rel="noreferrer">Open <ArrowRight size={13}/></a>}</div>;})}</div>}</section>;
}
function PublishingHistory({ setPage, focusedItem }) {
  const { apiBase, getHeaders } = useApiSession();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const headers = await getHeaders();
      const response = await fetch(apiBase + '/api/history', { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not load publishing history.');
      setHistory(data.history || []);
    } catch (err) { setError(err.message || 'Could not load publishing history.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!loading && focusedItem) {
      const element = document.getElementById('post-result-' + focusedItem);
      if (element) { element.scrollIntoView({ block: 'center' }); element.focus({ preventScroll: true }); }
    }
  }, [loading, focusedItem, history]);
  const statusLabel = status => ({ published: 'Published', failed: 'Failed', uploading: 'Uploading', processing: 'Processing', publishing: 'Publishing', queued: 'Queued', pending: 'Pending', draft: 'Draft', partial: 'Partially published', partially_published: 'Partially published', partial_success: 'Partially published' }[status] || status || 'Unknown');
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">PUBLISHING ACTIVITY</span><h1>Publishing history<span className="accent-dot">.</span></h1><p>Every saved post and its individual platform result.</p></div><button className="button button-outline" onClick={load} disabled={loading}><Activity size={14}/> Refresh</button></div>
    <ScheduledPosts/>
    {error && <div className="inline-notice wide-notice" role="alert">{error}</div>}
    {loading ? <section className="panel library-empty"><div className="loading-orbit"/><h3>Loading publishing history…</h3><p>Collecting your publishing records.</p></section> :
      history.length ? <div className="publishing-history-list">{history.map(post => <article className="panel history-post" id={'post-result-' + post.id} tabIndex={-1} key={post.id}><div className="history-post-heading"><div><span className="eyebrow">POST · {post.id.slice(0, 8)}</span><h3>{post.media?.filename || 'Video post'}</h3><p>{post.published_at ? 'Published ' + new Date(post.published_at).toLocaleString() : 'Created ' + new Date(post.created_at).toLocaleString()}</p></div><span className={'history-status status-' + (post.status || 'unknown')}>{statusLabel(post.status)}</span></div><div className="history-platform-list">{post.platforms.map(platform => {const Icon = platforms.find(item => item.id === platform.platform)?.icon || Film;const job=platform.job || {};return <div className="history-platform-row" key={platform.id}><span className={'platform-icon ' + (platform.platform || '')}><Icon size={16}/></span><div className="history-platform-copy"><b>{platform.platform.charAt(0).toUpperCase()+platform.platform.slice(1)}</b><span>{platform.title || platform.caption || 'Platform post'}</span>{job.error_message && <small>{job.error_message}</small>}</div><span className={'history-status status-' + (job.status || post.status || 'unknown')}>{statusLabel(job.status || post.status)}</span>{job.provider_post_url && <a className="text-button" href={job.provider_post_url} target="_blank" rel="noreferrer">Open <ArrowRight size={13}/></a>}</div>;})}</div></article>)}</div> :
      error ? <section className="panel library-empty"><div className="empty-graphic"><AlertCircle size={27}/></div><h3>Could not load publishing history.</h3><p>Try refreshing your publishing records.</p><button className="button button-outline" onClick={load}><RefreshCw size={15}/> Try again</button></section> :
      <section className="panel library-empty"><div className="empty-graphic"><Clock3 size={27}/></div><h3>No publishing history yet.</h3><p>Once a post is published, its platform results will appear here.</p><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Create a post</button></section>}
  </div>;
}

function EmptyPage({ type, setPage }) {
  const copy = type === 'library' ? ['MEDIA LIBRARY','Your video library.','Videos you upload will be organized here, ready to use in a post.','Upload a video','create'] : ['PUBLISHING HISTORY','Your publishing timeline.','Every platform result will appear here, with separate statuses and retry controls.','Create your first post','create'];
  return <div className="page-content"><div className="page-intro"><div><span className="eyebrow">{copy[0]}</span><h1>{copy[1]}<span className="accent-dot">.</span></h1><p>{copy[2]}</p></div></div><section className="panel large-empty"><div className="empty-graphic"><div/><Film size={27}/></div><h3>Nothing here just yet.</h3><p>Your workspace is ready for its first video.</p><button className="button button-primary" onClick={() => setPage(copy[4])}><Plus size={16}/>{copy[3]}</button></section></div>;
}


function TermsAndStorage() {
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">WORKSPACE POLICY</span><h1>Terms & storage<span className="accent-dot">.</span></h1><p>How ApnaFlow handles account connections, publishing, shared storage and deletion.</p></div></div>
    <section className="panel storage-policy-hero">
      <div><span className="eyebrow">SHARED R2 STORAGE POOL</span><h2>100 GiB application limit</h2><p>PostCircuit will enforce a shared 100 GiB active-storage cap across all users. This is an application limit, not a guarantee about Cloudflare billing or plan allowances.</p></div>
      <div className="storage-meter"><HardDrive size={24}/><div><b>100 GiB max</b><p>Application limit · Live usage is available in Media library when reported by the backend.</p></div></div>
    </section>
    <div className="policy-grid">
      <section className="panel policy-card"><h3>1. Shared storage</h3><p>All PostCircuit users share the same storage pool in the owner's private Cloudflare R2 bucket. The application will check available capacity before accepting an upload. Uploads may be paused when the shared limit is reached.</p></section>
      <section className="panel policy-card"><h3>2. Your files and ownership</h3><p>Each video is associated with the account that uploaded it. Other users and administrators must not access or remove another user's files without the required authorization.</p></section>
      <section className="panel policy-card"><h3>3. Deleting videos</h3><p>You can request deletion of videos you own. An administrator may delete another user's video only after that user grants permission. A confirmed deletion removes the video object from R2 and marks the database record deleted. Publishing history may remain. Deletion is blocked while active or scheduled publishing jobs depend on the video. Cancel scheduled jobs before removing their media. Cloud copies are eligible for automatic deletion 30 days after upload; keep your own backup. Deleted files cannot be restored from ApnaFlow.</p></section>
      <section className="panel policy-card"><h3>4. Storage is released after deletion</h3><p>Once deletion is confirmed in both storage and the database, the file's occupied space is returned to the shared pool. Failed or incomplete deletions must be flagged for retry rather than reported as complete.</p></section>
      <section className="panel policy-card"><h3>5. Service providers</h3><p>PostCircuit uses Supabase for authentication and database records, Cloudflare for application hosting and private video storage, Google/YouTube and Meta for authorized publishing. These providers process data under their own terms and privacy policies.</p></section>
      <section className="panel policy-card"><h3>6. Early-access service</h3><p>PostCircuit is currently an early-access tool for a small group. Uploading, deletion, account connections and publishing features may be introduced progressively. An on-screen preview is not confirmation that an external platform has published a post.</p></section>
      <section className="panel policy-card"><h3>7. Responsible use</h3><p>Only upload content you have the right to store and publish. Do not upload unlawful, harmful or infringing material, and do not attempt to access another user's account or files.</p></section>
      <section className="panel policy-card"><h3>8. Connected accounts</h3><p>One ApnaFlow workspace uses your verified Google sign-in. You may connect one YouTube channel, one eligible Instagram professional account and one Facebook Page. Once verified, each platform slot remains reserved to that channel, even after disconnecting. Instagram can be authorized without a Facebook account or Page; Facebook is optional. Only accounts explicitly authorized by their platform can be connected. Accounts Center membership is not proof of shared ownership.</p></section>
      <section className="panel policy-card"><h3>9. Authorization and account protection</h3><p>Confirming a connection binds the verified login or Instagram asset to your workspace. Facebook Page authorization and Meta Unified Instagram authorization are separately verified; a Facebook login cannot replace the locked Instagram asset. Disconnecting removes stored publishing credentials but does not erase channel claims, publishing history or trial history. Do not use another workspace to bypass account or trial limits. Contact support for a verified transfer or recovery.</p></section>
      <section className="panel policy-card"><h3>10. Publishing permissions and revocation</h3><p>Only publish to channels you own or are authorized to manage. You choose each destination and grant the necessary permissions. Tokens are encrypted server-side. You can disconnect in Channels or revoke access through the relevant platform; reconnect if authorization expires. A successful upload to ApnaFlow is not proof of publishing on a social platform.</p></section>
      <section className="panel policy-card"><h3>11. Membership and storage retention</h3><p>Subscription enforcement is currently disabled during early access. Future membership terms and prices will be disclosed before activation. The shared storage limit is 100 GiB, not an individual allowance. Cloud video copies become eligible for cleanup 30 days after upload; active publishing jobs may delay cleanup.</p></section>
      <section className="panel policy-card"><h3>12. Policy updates</h3><p>These early-access terms may change as PostCircuit develops. Material changes should be shown in the app before they take effect.</p></section>
    </div>
    <p><a href="/terms-of-service" target="_blank" rel="noreferrer">Terms of Service</a> · <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a></p>
    <div className="inline-notice wide-notice"><ShieldCheck size={16}/><span>Early-access policy. Read the full Terms of Service and Privacy Policy before connecting an account. These policies require legal review before public launch.</span></div>
  </div>;
}

function Settings({ user, entitlement }) {
  const displayName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.user_metadata?.user_name || (user?.email ? user.email.split('@')[0] : 'PostCircuit user');
  const avatarText = displayName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  return <div className="page-content settings-page">
    <div className="page-intro"><div><span className="eyebrow">PREFERENCES</span><h1>Workspace settings<span className="accent-dot">.</span></h1><p>Your profile and account controls.</p></div><span className="draft-pill"><span/> SIGNED IN</span></div>
    <section className="panel profile-settings-card">
      <div className="profile-settings-head"><div className="profile-large-avatar">{avatarText || 'U'}</div><div><span className="eyebrow">WORKSPACE PROFILE</span><h2>{displayName}</h2><p>{user?.email || 'No email available'}</p></div><span className="connected-label"><i/> ACCOUNT ACTIVE</span></div>
      <div className="profile-detail-grid"><div><span>WORKSPACE</span><b>Personal workspace</b></div><div><span>ACCOUNT EMAIL</span><b>{user?.email || 'Not available'}</b></div><div><span>AUTHENTICATION</span><b>{user?.app_metadata?.provider === 'google' ? 'Google sign-in' : 'Secure sign-in active'}</b></div><div><span>PROFILE STATUS</span><b>{user?.id ? 'Connected' : 'Not available'}</b></div></div>
    </section>
    <section className="panel profile-settings-card"><span className="eyebrow">APNAFLOW MEMBERSHIP</span><h2>{entitlement?.status === 'owner' ? 'Lifetime Premium' : entitlement?.status === 'paid' ? 'Premium' : entitlement?.status === 'trial' ? '7-day trial' : entitlement?.gate_enabled ? 'Subscription required' : entitlement ? 'Preview access' : 'Checking membership…'}</h2><p>{entitlement?.status === 'owner' ? 'Owner access · No expiration or payment required.' : entitlement?.status === 'trial' ? 'Trial ends ' + new Date(entitlement.trial_ends_at).toLocaleDateString() : entitlement?.gate_enabled ? 'Membership is managed by ApnaFlow.' : entitlement ? 'Subscription enforcement is not enabled yet.' : 'Membership status is unavailable until the server responds.'}</p></section>
    <div className="settings-lower-grid">
      <section className="panel settings-info-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><h3>Security & privacy</h3><p>Your PostCircuit session is authenticated. Connected platform permissions are managed separately under Channels.</p><span className="connected-label"><i/> SESSION ACTIVE</span></section>
      <section className="panel settings-info-card"><div className="settings-card-icon"><SlidersHorizontal size={18}/></div><h3>Workspace preferences</h3><p>This is your personal workspace. More profile and notification preferences can be added here as those controls become available.</p><span className="settings-muted-label">PERSONAL WORKSPACE</span></section>
    </div>
  </div>;
}

function LegalPage({ type }) {
  const privacy = type === 'privacy';
  const title = privacy ? 'Privacy Policy' : 'Terms of Service';
  return <main className="legal-page">
    <nav className="legal-nav"><a className="legal-brand" href="/"><img src="/postcircuit-mark.svg" alt=""/> ApnaFlow</a><a href="/">Back to ApnaFlow <ArrowRight size={14}/></a></nav>
    <article className="legal-content">
      <div className="eyebrow">APNAFLOW · BY CREOVIS</div>
      <h1>{title}<span className="accent-dot">.</span></h1>
      <p className="legal-updated">Effective date: 13 December 2026 · Last updated: 29 December 2026</p>
      {privacy ? <>
        <p>ApnaFlow is a publishing workflow product operated by CREOVIS. This policy explains how ApnaFlow handles information when you use the service at apnaflow.creovis.co.</p>
        <h2>1. Information we collect and process</h2>
        <p><b>Account information.</b> When you sign in with Google through Supabase Authentication, we receive account information made available by the sign-in flow, such as your email address, user identifier and basic profile details.</p>
        <p><b>Connected YouTube account information.</b> If you choose to connect YouTube, we process the channel information and authorisation permissions returned by Google, along with the credentials needed to maintain that connection.</p>
        <p><b>Connected Meta account information.</b> When you authorize Instagram or Facebook, we process verified account and Page identifiers, names, publishing permissions and encrypted access credentials. Meta Unified Login supports Instagram or Facebook sign-in without requiring a Facebook Page; it uses a business portfolio and the Instagram assets you grant. We store the verified portfolio and configuration identifiers encrypted alongside the credentials and do not infer a single Accounts Center identity from separate grants.</p>
        <p><b>Content and media.</b> Videos, captions, titles, descriptions and other post details you submit are processed to provide the upload and publishing features you choose to use.</p>
        <p><b>Technical and usage information.</b> Our hosting, database and security infrastructure may process request, diagnostic, device and error information needed to operate and protect the service. We retain a first-session identifier and onboarding timestamp to distinguish new and returning users; this record does not store OAuth access or refresh tokens.</p>
        <h2>2. Google API and YouTube data</h2>
        <p>When you connect a Google or YouTube account, Google displays the permissions requested and you choose whether to grant them. ApnaFlow uses authorised YouTube data to identify your channel and support the YouTube features you initiate, including preparing and uploading content where available.</p>
        <p>ApnaFlow's use and transfer of information received from Google APIs will comply with the Google API Services User Data Policy, including its Limited Use requirements. We do not sell Google user data, use it for advertising, or transfer it to third parties except as needed to provide the feature you requested, comply with law, or protect the service.</p>
        <p>You can revoke ApnaFlow's Google access from your Google Account security settings. Revocation may disable connected features. Removing a connection in the app may not automatically revoke Google's permission.</p>
        <h2>3. How we use information</h2>
        <p>We use information to authenticate users, connect supported channels, store and manage media and post details, carry out publishing actions requested by users, provide support, maintain security, troubleshoot errors and improve reliability.</p>
        <h2>4. Service providers</h2>
        <p>ApnaFlow uses Supabase for authentication and database services, Cloudflare for application hosting and media infrastructure, Google APIs when you connect Google or YouTube, and Meta APIs when you connect Instagram or Facebook. These providers process information as necessary to deliver their services and under their applicable terms and privacy commitments.</p>
        <h2>5. Storage and security</h2>
        <p>ApnaFlow is designed to use private application storage for uploaded media. Access to stored media and account information is intended to be limited to the service and authorised users. Google and Meta OAuth credentials are encrypted before being stored by the application. We use reasonable technical and organisational safeguards, but no online service can guarantee absolute security.</p>
        <h2>6. Retention and deletion</h2>
        <p>We retain account, connection, post and media information for as long as needed to provide the service, maintain security and meet legal obligations. You may request deletion of your account information or content by contacting CREOVIS through its <a href="https://creovis.co/contact">contact page</a>. Some records may be retained where required for security, dispute resolution or legal compliance. You can revoke Google or Meta access through the relevant platform. Disconnecting removes stored publishing credentials, while verified channel claims may be retained to prevent duplicate claims and trial abuse, subject to applicable law and deletion requests. Uploaded cloud videos become eligible for automatic deletion after 30 days; active publishing jobs may delay deletion. Publishing history may remain.</p>
        <h2>7. Your responsibilities and third-party services</h2>
        <p>You are responsible for ensuring that content you upload and publish is lawful and that you have the necessary rights and permissions. Connected platforms are independent services governed by their own terms and privacy policies.</p>
        <h2>8. Children</h2>
        <p>ApnaFlow is not designed for children and should not be used by anyone who is not permitted to use the connected services under their applicable age requirements.</p>
        <h2>9. Changes and contact</h2>
        <p>We may update this policy as the product or applicable requirements change. The latest version will be published at this URL. For privacy questions or requests, contact CREOVIS through <a href="https://creovis.co/contact">creovis.co/contact</a>.</p>
      </> : <>
        <p>These Terms of Service govern your access to and use of ApnaFlow, a publishing workflow product operated by CREOVIS. By using ApnaFlow, you agree to these Terms.</p>
        <h2>1. The service</h2>
        <p>ApnaFlow helps users prepare, manage and publish content to supported social platforms. Features may change, be limited, or be unavailable while the product is in early access. We do not guarantee uninterrupted availability or that every attempted post will be accepted by a third-party platform.</p>
        <h2>2. Accounts and connected channels</h2>
        <p>You are responsible for your account and for activity carried out through it. You may connect only social accounts that you own or are authorised to manage. You are responsible for maintaining access to your Google account and reviewing the permissions you grant. A workspace supports one verified YouTube channel, one eligible professional Instagram account and one Facebook Page. Each verified destination reserves its platform slot, including after disconnection. Reconnection restores access to the same destination; verified ownership transfers require support. Facebook is optional for Instagram authorization. Each grant is verified independently; confirming a connection binds its verified login or Instagram asset to your workspace. A locked Instagram asset cannot be substituted by a different Facebook authorization. Previously claimed channels cannot be reclaimed by another workspace without verified support-assisted recovery. Disconnecting a channel does not reset channel claims or trial history.</p>
        <h2>3. Your content and rights</h2>
        <p>You retain ownership of content you submit. You grant ApnaFlow and its service providers permission to host, process, transmit and adapt that content only as needed to operate the features you request. You confirm that you have all rights, licences, permissions and consents required to upload and publish your content.</p>
        <h2>4. Publishing and platform rules</h2>
        <p>You are responsible for reviewing your video, caption, title, description, audience settings and other publishing details before publishing. You must follow the terms, community guidelines, API rules and applicable policies of YouTube, Instagram, Facebook and any other connected platform. A successful action in ApnaFlow does not guarantee distribution, reach, recommendation or continued availability on a platform.</p>
        <h2>5. Shared media storage</h2>
        <p>ApnaFlow is designed around a shared application storage pool with a 100 GiB active-storage limit across users. This is an application-level limit, not a guarantee of Cloudflare plan capacity or billing allowances. Uploads may be paused when the limit is reached. Users should delete media they no longer need to release space. Cloud video copies are eligible for automatic deletion 30 days after upload, subject to active or scheduled publishing jobs. By scheduling a post, you authorize ApnaFlow to attempt publishing to the selected accounts at the chosen time, even when you are offline. Platform processing may delay publication; cancel a scheduled destination before dispatch to prevent the attempt. Deletion may be irreversible; do not rely on ApnaFlow as your only backup.</p>
        <h2>6. Acceptable use</h2>
        <p>You must not use ApnaFlow to violate law or another person's rights, upload malware or unlawful content, attempt unauthorised access, interfere with the service, evade platform limits, or misuse third-party APIs. We may restrict access when reasonably necessary to protect users, the service or third parties.</p>
        <h2>7. Third-party services</h2>
        <p>Google, YouTube, Meta and other connected platforms are independent services. Their availability, API permissions, publishing rules and decisions are outside CREOVIS's control. Your use of those services remains subject to their own terms.</p>
        <h2>8. Intellectual property</h2>
        <p>ApnaFlow's software, name, logos and service materials are owned by CREOVIS or its licensors. These Terms grant you a limited, non-exclusive, revocable right to use the service for its intended purpose. They do not transfer ownership of the service or your content.</p>
        <h2>9. Availability, disclaimers and liability</h2>
        <p>ApnaFlow is provided on an “as available” basis. To the extent permitted by applicable law, CREOVIS disclaims implied warranties and is not liable for indirect or consequential losses arising from use of the service. Nothing in these Terms limits rights or liability that cannot legally be limited.</p>
        <h2>10. Suspension and termination</h2>
        <p>You may stop using ApnaFlow at any time and revoke Google or Meta access through the relevant platform. We may suspend or terminate access for material breach, unlawful use or security risks. Data handling after termination is described in the <a href="/privacy-policy">Privacy Policy</a>.</p>
        <h2>11. Changes to these Terms</h2>
        <p>We may revise these Terms as ApnaFlow develops. The latest version will be posted at this URL with an updated effective date. Continued use after changes take effect constitutes acceptance to the extent permitted by law.</p>
        <h2>12. Contact</h2>
        <p>For questions about these Terms, contact CREOVIS through <a href="https://creovis.co/contact">creovis.co/contact</a>.</p>
      </>}
    </article>
    <footer className="legal-footer"><a href="/">ApnaFlow</a><span> A CREOVIS product · © 2026 ApnaFlow</span><a href={privacy ? "/terms-of-service" : "/privacy-policy"}>{privacy ? "Terms of Service" : "Privacy Policy"}</a></footer>
  </main>;
}

// Play the entrance animation once per public homepage load. Never delay an OAuth
// return, a legal route, an existing workspace session or reduced-motion users.
function shouldPlayApnaFlowReveal() {
  if (window.location.pathname !== '/' || window.location.search || window.location.hash) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    // Supabase uses this key pattern for persisted sessions. Check key names
    // only, so returning workspace users aren't shown the public intro.
    if (Object.keys(window.localStorage).some(key => /^sb-.+-auth-token$/.test(key))) return false;
    return true;
  } catch {
    return false;
  }
}

function ApnaFlowExpansionReveal({ onDone }) {
  const overlayRef = useRef(null);
  const tileRef = useRef(null);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const tile = tileRef.current;
    const landing = overlay?.parentElement?.querySelector('.af-landing');
    const root = document.documentElement;
    const originalOverflow = root.style.overflow;
    const originalInert = landing?.inert;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation;
    let timeout;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      onDone(false);
    };
    const skipOnEscape = (event) => {
      if (event.key === 'Escape') finish();
    };
    const skipIfReduced = (event) => {
      if (event.matches) finish();
    };

    if (!overlay || !tile || motion.matches || typeof tile.animate !== 'function') {
      finish();
      return;
    }

    // Keep the underlying page from scrolling or receiving focus while covered.
    root.style.overflow = 'hidden';
    if (landing) landing.inert = true;
    document.addEventListener('keydown', skipOnEscape);
    window.addEventListener('resize', finish);
    motion.addEventListener?.('change', skipIfReduced);

    try {
      const { width, height } = overlay.getBoundingClientRect();
      const scale = Math.ceil(Math.hypot(width, height) / tile.offsetWidth * 1.18);
      animation = tile.animate([
        { transform: 'scale(1)', offset: 0, easing: 'linear' },
        { transform: 'scale(1)', offset: .21, easing: 'cubic-bezier(.66,.04,.22,1)' },
        { transform: 'scale(' + scale + ')', offset: 1 },
      ], { duration: 1650, fill: 'both' });
      animation.onfinish = finish;
      // A hard cut: unmount the entire overlay when it covers the viewport.
      timeout = window.setTimeout(finish, 1850);
    } catch {
      finish();
    }

    return () => {
      done = true;
      animation?.cancel();
      window.clearTimeout(timeout);
      document.removeEventListener('keydown', skipOnEscape);
      window.removeEventListener('resize', finish);
      motion.removeEventListener?.('change', skipIfReduced);
      root.style.overflow = originalOverflow;
      if (landing) landing.inert = originalInert;
    };
  }, [onDone]);

  return <div ref={overlayRef} className="af-expansion-reveal" style={{
    position: 'fixed', inset: 0, zIndex: 2147483000, background: '#F5F2ED',
    display: 'grid', placeItems: 'center', overflow: 'hidden', touchAction: 'none',
  }}>
    <style>{'.af-expansion-skip{position:absolute;right:24px;bottom:24px;z-index:1;background:#F5F2ED;color:#111111;border:1px solid #111111;border-radius:999px;padding:12px 16px;opacity:0;pointer-events:none}.af-expansion-skip:focus-visible{opacity:1;pointer-events:auto;outline:3px solid #F34B32;outline-offset:3px}'}</style>
    <div ref={tileRef} aria-hidden="true" style={{
      width: 'clamp(80px, 6vw, 88px)', aspectRatio: 1, transformOrigin: 'center', willChange: 'transform',
    }}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="100%" height="100%" style={{ display: 'block' }}>
        <rect width="256" height="256" rx="58" fill="#111111" />
        <g transform="translate(52.715 50.51) scale(0.63)" fill="#F34B32">
          <path d="M 0,58 C 0,29 23,5 53,5 C 75,5 88,17 100,27 C 115,40 130,38 145,22 C 157,8 172,0 189,0 C 216,0 239,21 239,49 C 239,76 219,94 194,94 C 175,94 163,84 150,72 C 137,60 125,54 112,58 C 96,62 85,73 85,87 C 85,104 100,113 124,117 C 146,120 162,127 162,143 C 162,157 151,165 136,165 C 117,165 107,174 107,194 C 107,223 88,246 61,246 C 35,246 15,226 15,202 C 15,175 37,156 62,156 C 70,156 77,158 86,158 C 100,158 108,151 108,141 C 108,126 91,122 68,119 C 30,115 0,93 0,58 Z" />
        </g>
      </svg>
    </div>
    <button className="af-expansion-skip" type="button" onClick={() => onDone(false)}>Skip intro</button>
  </div>;
}

export default function App() {
  const [page, setPage] = useState('landing');
  const [showLandingReveal, setShowLandingReveal] = useState(shouldPlayApnaFlowReveal);
  const [user, setUser] = useState(null);
  const [authSessionKey, setAuthSessionKey] = useState(null);
  const [onboardingState, setOnboardingState] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [entitlement, setEntitlement] = useState(null);
  const [entitlementError, setEntitlementError] = useState('');
  const [signInLoading, setSignInLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.innerWidth <= 780);
  const [focusChannel, setFocusChannel] = useState('');
  const [focusedItem, setFocusedItem] = useState('');
  const workspaceApi = useApiSession();
  const [theme, setTheme] = useState(() => window.localStorage.getItem('postcircuit:theme') === 'light' ? 'light' : 'dark');

  useEffect(() => {
    if (user) setShowLandingReveal(false);
  }, [user]);
  useEffect(() => {
    if (!user?.id || !authSessionKey) return;
    let active = true;
    // Do not call Supabase from inside the auth-state listener (session lock).
    (async () => {
      try {
        const { data, error } = await supabase.rpc('apnaflow_onboarding_state');
        if (!error && typeof data === 'boolean' && active) {
          setOnboardingState({ userId: user.id, session: authSessionKey, firstSession: data });
        }
      } catch { /* Neutral greeting if the personalization service is unavailable. */ }
    })();
    return () => { active = false; };
  }, [user?.id, authSessionKey]);
  useEffect(() => {
    setEntitlement(null);
    setEntitlementError('');
    if (!user?.id) return;
    let active = true;
    const load = async () => {
      try {
        const headers = await workspaceApi.getHeaders();
        const response = await fetch(workspaceApi.apiBase + '/api/entitlement', { headers });
        if (!response.ok) throw new Error('Could not verify your ApnaFlow access.');
        const payload = await response.json();
        if (active) { setEntitlement({...payload, userId:user.id}); setEntitlementError(''); }
      } catch (error) { if (active) setEntitlementError(error.message); }
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.id]);

  useEffect(() => {
    window.localStorage.setItem('postcircuit:theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      // Restore an existing authenticated session after refresh or a new visit.
      setAuthSessionKey(sessionKey(data.session));
      setUser(data.session?.user ?? null);
      // The YouTube OAuth callback returns to /?page=accounts&connection=...
      // Restore that destination when the existing Supabase session is present.
      // This is a deliberate callback route, not a normal visit that bypasses welcome.
      const returnParams = new URLSearchParams(window.location.search);
      const validPages = ['overview', 'create', 'library', 'history', 'accounts', 'settings', 'terms', 'channel-instagram', 'channel-youtube', 'channel-facebook'];
      const requestedPage = returnParams.get('page');
      if (data.session?.user && validPages.includes(requestedPage)) {
        setPage(requestedPage);
        if (requestedPage.startsWith('channel-')) setFocusChannel(requestedPage.replace('channel-', ''));
      } else if (data.session?.user) {
        const savedPage = window.localStorage.getItem('postcircuit:last-page:' + data.session.user.id);
        setPage(validPages.includes(savedPage) ? savedPage : 'overview');
        if (savedPage?.startsWith('channel-')) setFocusChannel(savedPage.replace('channel-', ''));
      }
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setAuthSessionKey(sessionKey(session));
      setUser(session?.user ?? null);
      // A YouTube OAuth callback carries a return destination in the URL.
      // Restore Channels for any valid session event, including INITIAL_SESSION
      // after a full-page return from Google's consent screen.
      const returnParams = new URLSearchParams(window.location.search);
      const validPages = ['overview', 'create', 'library', 'history', 'accounts', 'settings', 'terms', 'channel-instagram', 'channel-youtube', 'channel-facebook'];
      const requestedPage = returnParams.get('page');
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
        if (validPages.includes(requestedPage)) {
          setPage(requestedPage);
          if (requestedPage.startsWith('channel-')) setFocusChannel(requestedPage.replace('channel-', ''));
        } else {
          const savedPage = window.localStorage.getItem('postcircuit:last-page:' + session.user.id);
          setPage(validPages.includes(savedPage) ? savedPage : 'overview');
        }
      } else if (event === 'SIGNED_OUT' || !session?.user) {
        setPage('landing');
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async () => {
    setAuthError('');
    if (!isSupabaseConfigured) {
      setAuthError('Supabase is not configured yet. Add the two Supabase environment variables in Cloudflare Pages.');
      return;
    }
    setSignInLoading(true);
    // If Google YouTube OAuth returned without a usable app session, keep the
    // user on the Channels destination through the app's Google sign-in round-trip.
    const returnParams = new URLSearchParams(window.location.search);
    const returnToAccounts = returnParams.get('page') === 'accounts' || returnParams.has('connection');
    const redirectUrl = new URL('/', 'https://apnaflow.creovis.co');
    if (returnToAccounts) {
      redirectUrl.searchParams.set('page', 'accounts');
      const connection = returnParams.get('connection');
      if (connection) redirectUrl.searchParams.set('connection', connection);
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl.toString() }
    });
    if (error) {
      setAuthError(error.message);
      setSignInLoading(false);
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) { setAuthError(error.message); return false; }
    setPage('landing');
    return true;
  }
  const titleMap = { overview: 'Overview', create: 'Create post', library: 'Media library', history: 'Publishing history', accounts: 'Channels', settings: 'Settings', terms: 'Terms & storage', 'channel-instagram': 'Instagram settings', 'channel-youtube': 'YouTube settings', 'channel-facebook': 'Facebook settings' };
  const subtitles = { overview: 'A clear view of your publishing workspace.', create: 'Prepare one video for all the right places.', library: 'Your private home for video assets.', history: 'Track every platform independently.', accounts: 'Your channels, connected on your terms.', settings: 'Your workspace preferences.', terms: 'Shared storage rules, permissions and deletion.', 'channel-instagram': 'Manage your Instagram connection.', 'channel-youtube': 'Manage your YouTube connection.', 'channel-facebook': 'Manage your Facebook connection.' };
  const validPages = ['overview', 'create', 'library', 'history', 'accounts', 'settings', 'terms', 'channel-instagram', 'channel-youtube', 'channel-facebook'];
  const go = (next, itemId) => {
    if (!validPages.includes(next)) return;
    setFocusedItem(typeof itemId === 'string' ? itemId : '');
    if (next.startsWith("channel-")) setFocusChannel(next.replace("channel-", ""));
    else if (next === "accounts") setFocusChannel("");
    setPage(next);
    if (window.innerWidth <= 780) setSidebarCollapsed(true);
    if (user?.id) window.localStorage.setItem('postcircuit:last-page:' + user.id, next);
    // Keep the active workspace page in the URL so a discarded/reloaded tab
    // returns to the same screen instead of silently falling back to Overview.
    const url = new URL(window.location.href);
    url.searchParams.set('page', next);
    url.searchParams.delete('connection');
    window.history.pushState({ page: next }, '', url);
  };
  useEffect(() => {
    const restorePageFromUrl = () => {
      setFocusedItem('');
      const requestedPage = new URLSearchParams(window.location.search).get('page');
      if (validPages.includes(requestedPage)) {
        setPage(requestedPage);
        if (user?.id) window.localStorage.setItem('postcircuit:last-page:' + user.id, requestedPage);
      }
    };
    window.addEventListener('popstate', restorePageFromUrl);
    return () => window.removeEventListener('popstate', restorePageFromUrl);
  }, [user?.id]);
  const legalPath = window.location.pathname;
  if (legalPath === '/privacy-policy') return <LegalPage type="privacy"/>;
  if (legalPath === '/terms-of-service') return <LegalPage type="terms"/>;
  if (authLoading || !user || page === 'landing') return <>
    <ApnaFlowLanding onEnter={signIn} busy={signInLoading} configError={authError}/>
    {showLandingReveal && !user && <ApnaFlowExpansionReveal onDone={setShowLandingReveal}/>}
  </>;
  if (entitlement?.userId === user.id && entitlement.gate_enabled && (entitlementError || !entitlement.has_access)) return <div className="app-shell" data-theme={theme}><main className="main-area"><section className="page-content"><div className="panel account-card"><span className="eyebrow">APNAFLOW ACCESS</span><h1>{entitlementError ? 'Access check unavailable' : !entitlement || entitlement.userId !== user.id ? 'Checking your access…' : 'Your subscription is not active.'}</h1><p>{entitlementError || (entitlement ? 'Your ApnaFlow trial or subscription has ended. A paid subscription is required to access the workspace. Checkout is not active yet.' : 'Verifying your account securely.')}</p><button className="button button-outline" onClick={signOut}>Sign out</button>{entitlementError && <button className="button button-outline" onClick={() => window.location.reload()}>Retry</button>}</div></section></main></div>;
  return <div className="app-shell" data-theme={theme} data-page={page}><Sidebar page={page} setPage={go} user={user} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(v => !v)} onClose={() => { if (window.innerWidth <= 780) setSidebarCollapsed(true); }}/><main className="main-area"><WorkspaceTopbar key={user.id + ':' + page} apiBase={workspaceApi.apiBase} getHeaders={workspaceApi.getHeaders} onNavigate={go} onSignOut={signOut} title={titleMap[page]} subtitle={subtitles[page]} onCreate={() => go('create')} theme={theme} overview={page === 'overview'} collapsed={sidebarCollapsed} onToggleSidebar={() => setSidebarCollapsed(v => !v)} onToggleTheme={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}/>{page === 'overview' ? <Overview key={user.id} setPage={go} user={user} firstSession={onboardingState?.userId === user.id && onboardingState.session === authSessionKey ? onboardingState.firstSession : null} entitlement={entitlement?.userId === user.id ? entitlement : null}/> : page === 'create' ? <CreatePost setPage={go} userId={user.id}/> : page === 'accounts' ? <Accounts setPage={go} user={user}/> : page.startsWith('channel-') ? <Accounts setPage={go} focusPlatform={focusChannel} user={user}/> : page === 'settings' ? <Settings user={user} entitlement={entitlement?.userId === user.id ? entitlement : null}/> : page === 'terms' ? <TermsAndStorage/> : page === 'library' ? <MediaLibrary setPage={go} focusedItem={focusedItem}/> : page === 'history' ? <PublishingHistory setPage={go} focusedItem={focusedItem}/> : <EmptyPage type={page} setPage={go}/>}</main></div>;
}
