import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, CheckCircle2, AlertCircle, Clock3, FileVideo2, LayoutDashboard, LogOut, Menu, Moon, Plus, Search, Sun, X } from 'lucide-react';
import { workspaceSearch, publishingNotifications } from './workspace-tools.js';

const statusLabels = { published:'Published', partial:'Partially published', failed:'Failed', pending:'In progress', draft:'Draft', unknown:'Not reported' };

export default function WorkspaceTopbar({ title, subtitle, onCreate, theme, onToggleTheme, overview, collapsed, onToggleSidebar, onNavigate, onSignOut, apiBase, getHeaders }) {
  const [panel,setPanel] = useState('');
  const [query,setQuery] = useState('');
  const [data,setData] = useState({media:null,history:null});
  const [loading,setLoading] = useState(false);
  const [errors,setErrors] = useState([]);
  const [reload,setReload] = useState(0);
  const [signingOut,setSigningOut] = useState(false);
  const [signoutError,setSignoutError] = useState('');
  const header = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    const closeOutside = event => { if (!header.current?.contains(event.target)) setPanel(''); };
    const handleKey = event => {
      if (event.key === 'Escape') { setPanel(''); input.current?.blur(); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.current?.focus(); setPanel('search'); }
    };
    document.addEventListener('pointerdown',closeOutside);
    document.addEventListener('keydown',handleKey);
    return () => { document.removeEventListener('pointerdown',closeOutside); document.removeEventListener('keydown',handleKey); };
  },[]);

  useEffect(() => {
    if (!panel) return;
    const controller = new AbortController();
    let active = true;
    const endpoints = panel === 'search' ? ['media','history'] : ['history'];
    setLoading(true); setErrors([]); setData({media:null,history:null});
    (async () => {
      try {
        const headers = await getHeaders();
        const results = await Promise.allSettled(endpoints.map(async name => {
          const response = await fetch(apiBase + '/api/' + name,{headers,signal:controller.signal});
          const body = await response.json();
          if (!Array.isArray(body[name]) || (!response.ok && !(name === 'media' && body.error === 'storage_usage_unavailable'))) {
            throw new Error(name + ' unavailable');
          }
          return body[name];
        }));
        if (!active) return;
        const next = {media:null,history:null};
        const failed = [];
        results.forEach((result,i) => {
          if (result.status === 'fulfilled') next[endpoints[i]] = result.value;
          else failed.push(endpoints[i] === 'media' ? 'media library' : 'publishing history');
        });
        setData(next); setErrors(failed);
      } catch { if (active) setErrors(['workspace data']); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  },[panel,apiBase,reload]);

  const results = workspaceSearch(query,data.media || [],data.history || []);
  const notifications = publishingNotifications(data.history || []);
  const navigate = (page,id) => { setPanel(''); setQuery(''); onNavigate(page,id); };
  const signOut = async () => {
    if (signingOut) return;
    setPanel(''); setSigningOut(true); setSignoutError('');
    try { if (await onSignOut() === false) setSignoutError('Could not sign out. Please try again.'); }
    catch { setSignoutError('Could not sign out. Please try again.'); }
    finally { setSigningOut(false); }
  };
  const renderResults = (items,label,Icon) => items.length > 0 && <div className="wt-group"><div className="wt-group-label">{label}</div>{items.map(item => <button className="wt-result" key={item.page + (item.id || '')} onClick={() => navigate(item.page,item.id)}><Icon size={17}/><span><b>{item.title}</b>{item.status && <small>{statusLabels[item.status]}</small>}</span><ArrowRight size={14}/></button>)}</div>;
  return <header className="topbar workspace-topbar" ref={header}>
    <div className="topbar-heading"><button className="ov-mobile-menu" onClick={onToggleSidebar} aria-label={collapsed ? 'Open navigation' : 'Close navigation'} aria-expanded={!collapsed}><Menu size={21}/></button><div><div className="breadcrumb">Workspace <span>/</span> {title}</div><p>{subtitle}</p></div></div>
    <div className="wt-search"><div className="wt-search-field"><Search size={17}/><input ref={input} aria-label="Search workspace" aria-controls={panel === 'search' ? 'wt-search-results' : undefined} value={query} placeholder="Search workspace" onFocus={() => setPanel('search')} onClick={() => setPanel('search')} onChange={event => {setQuery(event.target.value);setPanel('search');}} onKeyDown={event => {if(event.key === 'Enter'){const first = [...results.pages,...results.media,...results.posts][0]; if(first){event.preventDefault();navigate(first.page,first.id);input.current?.blur();}}}}/>{query ? <button aria-label="Clear search" onClick={() => {setQuery('');input.current?.focus();}}><X size={15}/></button> : <kbd>Ctrl K</kbd>}</div>
    {panel === 'search' && <section className="wt-popover wt-search-results" id="wt-search-results" aria-label="Workspace search results">
      {renderResults(results.pages,'Workspace pages',LayoutDashboard)}
      {renderResults(results.media,'Media files',FileVideo2)}
      {renderResults(results.posts,'Publishing records',Clock3)}
      {loading && <p className="wt-message" role="status">Loading saved content…</p>}
      {errors.length > 0 && <p className="wt-message" role="status">Could not load {errors.join(' and ')}. <button className="wt-text-button" onClick={() => setReload(value=>value+1)}>Retry</button></p>}
      {!loading && !errors.length && !results.pages.length && !results.media.length && !results.posts.length && <p className="wt-message">No matching pages, videos or posts.</p>}
    </section>}</div>
    <div className="top-actions">
      <div className="wt-notification"><button type="button" className="icon-button wt-icon" title="Notifications" aria-label="Notifications" aria-expanded={panel === 'notifications'} onClick={() => setPanel(value=>value === 'notifications' ? '' : 'notifications')}><Bell size={19}/></button>
      {panel === 'notifications' && <section className="wt-popover wt-notifications-list" aria-label="Publishing notifications"><div className="wt-popover-heading"><div><h2>Notifications</h2><p>Recent publishing updates</p></div><button className="wt-close" aria-label="Close notifications" onClick={() => setPanel('')}><X size={18}/></button></div>
      {loading ? <p className="wt-message" role="status">Loading publishing updates…</p> : errors.length ? <p className="wt-message" role="status">Publishing updates unavailable. <button className="wt-text-button" onClick={() => setReload(value=>value+1)}>Retry</button></p> : notifications.length ? notifications.map(item => {
        const Icon = item.status === 'published' ? CheckCircle2 : item.status === 'pending' ? Clock3 : AlertCircle;
        return <button className="wt-result wt-notice-result" key={item.id} onClick={() => navigate('history',item.id)}><Icon className={'wt-status-' + item.status} size={20}/><span><b>{statusLabels[item.status]} · {item.title}</b><small>{item.destinations.join(', ')}{item.date && ' · ' + item.date.toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></span><ArrowRight size={14}/></button>;
      }) : <p className="wt-message">No publishing updates yet.</p>}
      <button className="wt-history-link" onClick={() => navigate('history')}>View publishing history <ArrowRight size={15}/></button></section>}</div>
      <button className="icon-button theme-toggle wt-icon" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</button>
      {!overview && <button className="button button-primary top-create" onClick={onCreate}><Plus size={16}/> New post</button>}
      <button type="button" className="wt-signout" onClick={signOut} aria-label="Sign out" title="Sign out" disabled={signingOut}><LogOut size={17}/><span>{signingOut ? 'Signing out…' : 'Sign out'}</span></button>
    </div>
    {signoutError && <div className="wt-signout-error" role="alert">{signoutError}</div>}
  </header>;
}
