import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  Activity, ArrowDownRight, ArrowRight, Bell, Check, ChevronDown, CircleHelp,
  Clock3, CloudUpload, Command, FileVideo2, Film, Gauge, Instagram, LayoutDashboard,
  Link2, Menu, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles,
  Youtube, Facebook, X, Play, Upload, WandSparkles, LogOut, SlidersHorizontal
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

function StockVideo({ src, poster, alt, className = 'pc-stock-video' }) {
  return <>
    <img className="pc-stock-image pc-video-poster" src={poster} alt={alt} loading="eager" />
    <video className={className} src={src} poster={poster} autoPlay muted loop playsInline preload="none"
      aria-label={alt}
      onError={(event) => event.currentTarget.classList.add('pc-video-unavailable')} />
  </>;
}

function Landing({ onEnter, busy, configError }) {
  useEffect(() => {
    const root = document.querySelector('.pc-home');
    if (!root) return undefined;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lenis;
    let cloudEffect;
    let rafId;
    let gsapRuntime;
    let destroyed = false;

    const boot = async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import('lenis'),
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (destroyed) return;
      await import('lenis/dist/lenis.css');
      gsap.registerPlugin(ScrollTrigger);
      gsapRuntime = gsap;

      if (!reduceMotion) {
        lenis = new Lenis({
          autoRaf: false,
          duration: 1.15,
          smoothWheel: true,
          wheelMultiplier: 0.9,
          touchMultiplier: 1.15,
          anchors: true,
        });
        lenis.on('scroll', ScrollTrigger.update);
        const tick = (time) => lenis?.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        rafId = tick;
      }

      const ctx = gsap.context(() => {
        if (!reduceMotion) {
          const hero = gsap.timeline({
            defaults: { ease: 'power3.inOut' },
            scrollTrigger: {
              trigger: '.pc-opening-sequence',
              start: 'top top',
              end: '+=245%',
              pin: true,
              scrub: 1.1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });

          hero
            .fromTo('.pc-hero-copy', { y: 0, autoAlpha: 1 }, { y: -115, autoAlpha: 0, duration: 0.75 }, 0)
            .fromTo('.pc-opening-center', { scale: 0.78, rotate: -5, y: 70 }, { scale: 1.12, rotate: 0, y: 0, duration: 1.3 }, 0)
            .fromTo('.pc-orbit-copy--intro', { autoAlpha: 0, y: 35 }, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.28)
            .fromTo('.pc-float--left', { x: -260, y: -160, rotate: -22, autoAlpha: 0, scale: 0.68 }, { x: 0, y: 0, rotate: -8, autoAlpha: 1, scale: 1, duration: 1.05 }, 0.32)
            .fromTo('.pc-float--right', { x: 280, y: -125, rotate: 20, autoAlpha: 0, scale: 0.72 }, { x: 0, y: 0, rotate: 7, autoAlpha: 1, scale: 1, duration: 1.05 }, 0.48)
            .fromTo('.pc-float--lower-left', { x: -190, y: 190, rotate: 18, autoAlpha: 0, scale: 0.65 }, { x: 0, y: 0, rotate: 5, autoAlpha: 1, scale: 1, duration: 1.1 }, 0.72)
            .fromTo('.pc-float--lower-right', { x: 220, y: 175, rotate: -16, autoAlpha: 0, scale: 0.7 }, { x: 0, y: 0, rotate: -6, autoAlpha: 1, scale: 1, duration: 1.1 }, 0.9)
            .fromTo('.pc-orbit-stamp', { scale: 0, rotate: -35, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.5 }, 1.1)
            .to('.pc-opening-center', { scale: 0.86, x: () => window.matchMedia('(max-width: 700px)').matches ? -35 : -230, y: -8, duration: 0.8 }, 1.65)
            .to('.pc-float--left', { x: -90, y: 110, rotate: -13, duration: 0.8 }, 1.65)
            .to('.pc-float--right', { x: 90, y: -90, rotate: 12, duration: 0.8 }, 1.65)
            .to('.pc-float--lower-left', { x: -70, y: 90, rotate: 8, duration: 0.8 }, 1.65)
            .to('.pc-float--lower-right', { x: 80, y: 80, rotate: -10, duration: 0.8 }, 1.65)
            .fromTo('.pc-orbit-copy--final', { autoAlpha: 0, x: 80 }, { autoAlpha: 1, x: 0, duration: 0.55 }, 2.0)
            .to('.pc-orbit-copy--intro', { autoAlpha: 0, y: -30, duration: 0.35 }, 2.0);

          if (window.matchMedia('(min-width: 701px)').matches) {
            const waterfall = gsap.timeline({
              scrollTrigger: {
                trigger: '.pc-waterfall',
                start: 'top top+=76',
                end: '+=185%',
                pin: '.pc-waterfall-layout',
                scrub: 1,
                anticipatePin: 1,
                invalidateOnRefresh: true,
              },
            });
            waterfall
              .fromTo('.cascade-a', { xPercent: -125, yPercent: -85, rotate: -22, scale: 0.72, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, rotate: -4, scale: 1, autoAlpha: 1, duration: 1 }, 0)
              .fromTo('.cascade-b', { xPercent: 120, yPercent: -100, rotate: 19, scale: 0.72, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, rotate: 0, scale: 1, autoAlpha: 1, duration: 1 }, 0.28)
              .fromTo('.cascade-c', { xPercent: -105, yPercent: 115, rotate: 17, scale: 0.72, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, rotate: 0, scale: 1, autoAlpha: 1, duration: 1 }, 0.58)
              .fromTo('.cascade-d', { xPercent: 115, yPercent: 105, rotate: -18, scale: 0.72, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, rotate: 0, scale: 1, autoAlpha: 1, duration: 1 }, 0.88)
              .to('.pc-waterfall-gallery', { scale: 0.94, duration: 0.6 }, 1.85);
  
  
          } else {
            gsap.utils.toArray('.pc-cascade-card').forEach((card, index) => {
              gsap.fromTo(card, { y: index % 2 ? 100 : -100, autoAlpha: 0, rotate: index % 2 ? 9 : -9 }, {
                y: 0, autoAlpha: 1, rotate: 0, duration: 0.9, ease: 'power3.out',
                scrollTrigger: { trigger: card, start: 'top 90%', once: true },
              });
            });
          }
          gsap.fromTo('.pc-release-board', { x: 110, autoAlpha: 0, rotateY: -12 }, {
            x: 0, autoAlpha: 1, rotateY: 0, duration: 1.1, ease: 'power3.out',
            scrollTrigger: { trigger: '.pc-release-editorial', start: 'top 65%', once: true },
          });

          gsap.fromTo('.pc-method-title', { y: 90, autoAlpha: 0 }, {
            y: 0, autoAlpha: 1, duration: 1, ease: 'power3.out',
            scrollTrigger: { trigger: '.pc-method-editorial', start: 'top 78%', once: true },
          });

          gsap.utils.toArray('.pc-editorial-line').forEach((line) => {
            gsap.fromTo(line, { y: 70, autoAlpha: 0 }, {
              y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out',
              scrollTrigger: { trigger: line, start: 'top 88%', once: true },
            });
          });

          gsap.utils.toArray('.pc-cascade-card').forEach((card, index) => {
            gsap.fromTo(card, {
              y: index % 2 ? 150 : -120,
              x: index % 2 ? 70 : -70,
              rotate: index % 2 ? 12 : -12,
              autoAlpha: 0,
            }, {
              y: 0, x: 0, rotate: 0, autoAlpha: 1, duration: 1.15,
              ease: 'power3.out',
              scrollTrigger: { trigger: card, start: 'top 88%', once: true },
            });
          });
        } else {
          gsap.set('.pc-float, .pc-orbit-copy, .pc-orbit-stamp, .pc-method-title, .pc-editorial-line, .pc-cascade-card', { clearProps: 'all' });
        }
      }, root);
      root._pcGsapContext = ctx;

      if (!reduceMotion) {
        const cloudHost = root.querySelector('.pc-cloud-field');
        try {
          const [{ default: CLOUDS2 }, THREE] = await Promise.all([
            import('vanta/dist/vanta.clouds2.min'),
            import('three'),
          ]);
          if (!destroyed && cloudHost) {
            cloudEffect = CLOUDS2({
              el: cloudHost,
              THREE,
              mouseControls: true,
              touchControls: false,
              gyroControls: false,
              minHeight: 240,
              minWidth: 240,
              backgroundColor: 0x090809,
              skyColor: 0x120d10,
              cloudColor: 0x32171b,
              lightColor: 0x6c3036,
              speed: 0.35,
              scale: 2.2,
              scaleMobile: 2.8,
            });
          }
        } catch (error) {
          console.warn('PostCircuit cloud atmosphere unavailable; using CSS fallback.', error);
        }
      }
      requestAnimationFrame(() => ScrollTrigger.refresh());
      root.classList.add('pc-motion-ready');
    };

    boot().catch((error) => {
      console.error('PostCircuit motion runtime could not initialize.', error);
      root.classList.add('pc-motion-fallback');
    });
    return () => {
      destroyed = true;
      if (cloudEffect) cloudEffect.destroy();
      if (gsapRuntime && rafId) gsapRuntime.ticker.remove(rafId);
      if (lenis) lenis.destroy();
      root._pcGsapContext?.revert();
      delete root._pcGsapContext;
    };
  }, []);

  return <main className="landing pc-home">
    <div className="pc-cloud-field" aria-hidden="true" />
    <div className="pc-grain" aria-hidden="true" />
    <nav className="pc-nav">
      <a className="pc-wordmark" href="#top" aria-label="PostCircuit home"><span className="pc-mark"><i/><i/><i/></span><span>postcircuit</span><sup>®</sup></a>
      <div className="pc-nav-links"><a href="#method">The system</a><a href="#formats">The formats</a><a href="#network">Network</a></div>
      <button className="pc-nav-cta" onClick={onEnter} disabled={busy}>{busy ? 'Connecting' : 'Sign in'} <ArrowUpRightIcon /></button>
    </nav>

    <section className="pc-opening-sequence" id="top">
      <div className="pc-opening-stage">
        <div className="pc-opening-topline"><span>POSTCIRCUIT / INDEPENDENT RELEASE SYSTEM</span><span>BUILT FOR THE PEOPLE BEHIND THE CUT</span></div>
        <div className="pc-hero-copy">
          <span className="pc-kicker"><i/> THE WORK AFTER THE EDIT <small className="pc-origin-tag">FROM THE CREOVIS STUDIO</small></span>
          <h1>Make once.<br/><em>Move everywhere.</em></h1>
          <p>Your edit is done. PostCircuit takes it from master file to platform-ready release — without sending your team back to square one.</p>
          <a href="#method" className="pc-scroll-prompt"><span>SCROLL TO UNFOLD THE STORY</span><b>↓</b></a>
        </div>

        <div className="pc-orbit-copy pc-orbit-copy--intro"><span>01 / THE MASTER</span><strong>It starts<br/>with one.</strong><small>One finished edit. One source of truth.</small></div>
        <div className="pc-orbit-copy pc-orbit-copy--final"><span>02 / THE MULTIPLIER</span><strong>One story.<br/><em>Many lives.</em></strong><small>Prepared for the shape of every destination.</small></div>
        <div className="pc-orbit-stamp">CUT<br/>001</div>

        <div className="pc-opening-center pc-media-placeholder pc-media--master" data-media-slot="hero-master" aria-label="Master film footage">
          <StockVideo src="https://www.pexels.com/download/video/9808525/" poster="https://images.pexels.com/videos/9808525/actors-amateur-at-home-crew-9808525.jpeg?auto=compress&cs=tinysrgb&w=1600" alt="Filmmakers in a red studio" />
          <div className="pc-media-overlay"><span>MASTER / 00:01:24:18</span><b>THE SOURCE FILM</b><i>SAMPLE MASTER / STOCK FOOTAGE</i></div>
          <div className="pc-media-play"><Play size={22} fill="currentColor"/></div>
          <div className="pc-film-edge"><span>PC—001</span><span>24 FPS</span></div>
        </div>

        <div className="pc-float pc-float--left pc-media-placeholder pc-media--portrait" data-media-slot="hero-left" aria-label="Vertical city footage">
          <StockVideo src="https://www.pexels.com/download/video/7114939/" poster="https://images.pexels.com/videos/7114939/black-black-model-black-people-chinatown-7114939.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Woman walking through neon-lit Chinatown" />
          <span className="pc-float-index">A / 9:16</span><b>THE CLOSE-UP</b><small>VERTICAL CUT</small>
        </div>
        <div className="pc-float pc-float--right pc-media-placeholder pc-media--wide" data-media-slot="hero-right" aria-label="Behind the scenes production footage">
          <StockVideo src="https://www.pexels.com/download/video/34377521/" poster="https://images.pexels.com/videos/34377521/pexels-photo-34377521.jpeg?auto=compress&cs=tinysrgb&w=1200" alt="Crew setting up a film production" />
          <span className="pc-float-index">B / 16:9</span><b>THE WIDE FRAME</b><small>YOUTUBE / LONG-FORM</small>
        </div>
        <div className="pc-float pc-float--lower-left pc-media-placeholder pc-media--detail" data-media-slot="hero-detail-left" aria-label="Film production still">
          <img className="pc-stock-image" src="https://images.pexels.com/videos/34377521/pexels-photo-34377521.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Film crew setting up a production scene" loading="lazy"/>
          <span className="pc-float-index">C / DETAIL</span><b>CAPTION / CONTEXT</b>
        </div>
        <div className="pc-float pc-float--lower-right pc-media-placeholder pc-media--portrait pc-media--warm" data-media-slot="hero-detail-right" aria-label="Neon city vertical footage still">
          <img className="pc-stock-image" src="https://images.pexels.com/videos/7114939/black-black-model-black-people-chinatown-7114939.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Woman walking through a neon-lit city street" loading="lazy"/>
          <span className="pc-float-index">D / REEL</span><b>THE RELEASE</b><small>INSTAGRAM / FACEBOOK</small>
        </div>

        <div className="pc-opening-footer"><span>MAKE <i>—</i> ADAPT <i>—</i> RELEASE</span><span>SCROLL / 01—03</span></div>
      </div>
    </section>

    <section className="pc-method-editorial" id="method">
      <div className="pc-editorial-kicker"><span>01 — THE METHOD</span><span>FROM TIMELINE TO TIMELINE</span></div>
      <div className="pc-method-heading">
        <h2 className="pc-method-title">The edit is<br/>finished. <em>The work<br/>isn't.</em></h2>
        <p>Publishing shouldn't mean rebuilding the same release three times. PostCircuit takes the finished source and carries it through preparation, platform details and release tracking.</p>
      </div>
      <div className="pc-process-rail" aria-label="PostCircuit release workflow">
        <div className="pc-process-step"><span>01</span><b>INGEST</b><small>One finished master</small></div>
        <div className="pc-process-step"><span>02</span><b>ADAPT</b><small>Formats & platform copy</small></div>
        <div className="pc-process-step"><span>03</span><b>RELEASE</b><small>Connected destinations</small></div>
        <div className="pc-process-step"><span>04</span><b>VERIFY</b><small>Know what went live</small></div>
      </div>
      <div className="pc-editorial-rule"><span>THE LAST MILE, RE-ENGINEERED</span><span>SCROLL TO EXPLORE ↓</span></div>
    </section>

    <section className="pc-waterfall" id="formats">
      <div className="pc-waterfall-head"><span>02 — THE WATERFALL</span><span>ONE MASTER / MULTIPLE OUTPUTS</span></div>
      <div className="pc-waterfall-layout">
        <div className="pc-waterfall-copy">
          <span className="pc-red-index">01 / PREPARE</span>
          <h2 className="pc-editorial-line">A single source.<br/><em>Every shape.</em></h2>
          <p className="pc-editorial-line">The master stays intact while each destination gets its own format, caption and publishing details.</p>
          <div className="pc-waterfall-note"><span>FORMAT ISN'T AN AFTERTHOUGHT.</span><b>IT'S PART OF THE RELEASE.</b></div>
        </div>
        <div className="pc-waterfall-gallery">
          <div className="pc-cascade-card cascade-a pc-media-placeholder" data-media-slot="waterfall-a"><img className="pc-stock-image" src="https://images.pexels.com/videos/7114939/black-black-model-black-people-chinatown-7114939.jpeg?auto=compress&cs=tinysrgb&w=1000" alt="Night street vertical footage" loading="lazy"/><span>01 / SHORTS</span><b>9:16</b><small>YOUTUBE</small></div>
          <div className="pc-cascade-card cascade-b pc-media-placeholder" data-media-slot="waterfall-b"><img className="pc-stock-image" src="https://images.pexels.com/videos/34377521/pexels-photo-34377521.jpeg?auto=compress&cs=tinysrgb&w=1000" alt="Film production crew preparing a set" loading="lazy"/><span>02 / REELS</span><b>9:16</b><small>INSTAGRAM</small></div>
          <div className="pc-cascade-card cascade-c pc-media-placeholder" data-media-slot="waterfall-c"><img className="pc-stock-image" src="https://images.pexels.com/videos/9808525/actors-amateur-at-home-crew-9808525.jpeg?auto=compress&cs=tinysrgb&w=1000" alt="Filmmakers in a red studio" loading="lazy"/><span>03 / PAGE</span><b>9:16</b><small>FACEBOOK</small></div>
          <div className="pc-cascade-card cascade-d pc-media-placeholder" data-media-slot="waterfall-d"><img className="pc-stock-image" src="https://images.pexels.com/videos/7114939/black-black-model-black-people-chinatown-7114939.jpeg?auto=compress&cs=tinysrgb&w=1000" alt="Neon-lit city scene" loading="lazy"/><span>04 / MASTER</span><b>16:9</b><small>LONG-FORM</small></div>
          <div className="pc-cascade-caption">ONE FILM / FOUR DELIVERABLES / ZERO RE-UPLOADS</div>
        </div>
      </div>
    </section>

    <section className="pc-release-editorial" id="network">
      <div className="pc-release-top"><span>03 — DISTRIBUTION</span><span>THE RELEASE DESK</span></div>
      <div className="pc-release-composition">
        <div className="pc-release-copy"><span className="pc-red-index">CONNECTED DESTINATIONS</span><h2 className="pc-editorial-line">Ready when<br/><em>you are.</em></h2><p className="pc-editorial-line">Prepare platform-specific details, publish to connected channels and see what actually went live — from one place.</p></div>
        <div className="pc-release-board">
          <div className="pc-release-board-head"><span>CHANNEL</span><span>FORMAT</span><span>ROUTE</span></div>
          <div className="pc-release-row"><b><Instagram/> Instagram</b><span>Reels</span><i>01 / READY</i></div>
          <div className="pc-release-row"><b><Youtube/> YouTube</b><span>Video / Shorts</span><i>02 / READY</i></div>
          <div className="pc-release-row"><b><Facebook/> Facebook</b><span>Page Reels</span><i>03 / READY</i></div>
          <div className="pc-release-board-foot"><span>ONE RELEASE DESK</span><span>STATUS STAYS VISIBLE <i/></span></div>
        </div>
      </div>
    </section>

    <section className="pc-closing">
      <div className="pc-closing-ghost">PC</div>
      <span className="pc-kicker"><i/> THE WORK AFTER THE EDIT</span>
      <h2>Finish the edit.<br/><em>Move the work.</em></h2>
      <p>One source. Every destination. One less thing between the cut and the world.</p>
      <button className="pc-end-cta" onClick={onEnter} disabled={busy}>{busy ? 'Connecting' : 'Enter PostCircuit'} <ArrowUpRightIcon/></button>
    </section>
    <footer className="pc-footer"><a className="pc-wordmark" href="#top"><span className="pc-mark"><i/><i/><i/></span><span>postcircuit</span><sup>®</sup></a><span>THE WORK AFTER THE EDIT. <small className="pc-stock-credit">AN INDEPENDENT PRODUCT · BUILT AT CREOVIS · SAMPLE FOOTAGE: PEXELS</small></span><div><a href="/privacy-policy">Privacy</a><a href="/terms-of-service">Terms</a><span>© 2026 POSTCIRCUIT</span></div></footer>
    {configError && <p role="alert" className="auth-error pc-auth-error">{configError}</p>}
  </main>;
}

function ArrowUpRightIcon() {
  return <ArrowRight size={15} className="pc-arrow-icon"/>;
}

function Sidebar({ page, setPage, user, onSignOut, collapsed, onToggle, onClose }) {
  return <><div className={`sidebar-backdrop ${collapsed ? "" : "visible"}`} onClick={onClose}/><aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
    <button className="sidebar-collapse-button" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}><Menu size={17}/></button>
    <div className="sidebar-brand"><Brand/><span className="workspace-tag">WORKSPACE</span></div>
    <div className="workspace-switch"><div className="workspace-avatar">B</div><div><b>My workspace</b><small>Personal space</small></div><ChevronDown size={15}/></div>
    <div className="nav-caption">WORKSPACE</div>
    <div className="nav-list">{navItems.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); onClose(); }}><item.icon size={17}/><span>{item.label}</span>{item.id === 'create' && <kbd>⌘ K</kbd>}</button>)}</div>
    <div className="nav-caption channels-caption">CHANNEL SETTINGS <span className="tiny-plus">+</span></div>
    {platforms.map(p => <button className={`channel-nav ${page === "channel-" + p.id ? "active" : ""}`} key={p.id} onClick={() => { setPage("channel-" + p.id); onClose(); }} title={p.name + " settings"}><span className={`platform-icon ${p.tone}`}><p.icon size={15}/></span><span>{p.name}</span><i className="connection-off"/></button>)}
    <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Get help setting up your channels.</p><button onClick={() => setPage('accounts')}>View setup guide <ArrowRight size={13}/></button></div><button className="nav-item" onClick={() => setPage('settings')}><Settings2 size={17}/> Settings</button><div className="user-row"><div className="user-avatar">{((user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "U").split(/\s+/).map(part => part[0]).slice(0,2).join('')).toUpperCase()}</div><div className="user-identity"><b>{user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || "Your account"}</b><small>{user?.email || "Signed-in account"}</small></div><button className="signout-button" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={15}/></button></div></div>
  </aside></>;
}

function Topbar({ title, subtitle, onCreate }) {
  return <header className="topbar"><div className="topbar-heading"><div><div className="breadcrumb">Workspace <span>/</span> {title}</div><p>{subtitle}</p></div></div><div className="top-actions"><button className="icon-button" aria-label="Search"><Search size={17}/></button><button className="icon-button notification" aria-label="Notifications"><Bell size={17}/></button><button className="button button-primary top-create" onClick={onCreate}><Plus size={16}/> New post</button></div></header>;
}

function StatCard({ label, value, note, icon: Icon, accent }) {
  return <div className="stat-card"><div className="stat-head"><span>{label}</span><span className={`stat-icon ${accent || ''}`}><Icon size={16}/></span></div><strong>{value}</strong><small>{note}</small></div>;
}

function Overview({ setPage, userId }) {
  const { apiBase, getHeaders } = useApiSession();
  const [stats, setStats] = useState({ media: null, history: null, accounts: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError('');
      try {
        const headers = await getHeaders();
        const results = await Promise.all([
          fetch(apiBase + '/api/media', { headers }),
          fetch(apiBase + '/api/history', { headers }),
          fetch(apiBase + '/api/accounts', { headers }),
        ]);
        const payloads = await Promise.all(results.map(response => response.json().catch(() => ({}))));
        const failed = results.findIndex(response => !response.ok);
        if (failed >= 0) throw new Error(payloads[failed].message || payloads[failed].error || 'Some workspace information could not be loaded.');
        if (active) setStats({ media: payloads[0], history: payloads[1], accounts: payloads[2] });
      } catch (err) { if (active) setError(err.message || 'Could not load workspace overview.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [apiBase, userId]);
  const mediaItems = stats.media?.media || [];
  const historyItems = stats.history?.history || [];
  const accounts = (stats.accounts?.accounts || []).filter(account => ['connected','active','ready'].includes(String(account.status || '').toLowerCase()));
  const drafts = (() => { try { const d = JSON.parse(localStorage.getItem('postcircuit:create-draft:' + userId) || '{}'); return d.title || d.caption || d.instagramCaption || d.facebookCaption || d.uploadedMediaId ? 1 : 0; } catch { return 0; } })();
  const steps = [accounts.length > 0, mediaItems.length > 0, historyItems.length > 0 || drafts > 0];
  const complete = steps.filter(Boolean).length;
  const recent = historyItems.slice(0, 4);
  const fmtDate = value => value ? new Date(value).toLocaleString() : 'Date unavailable';
  return <div className="page-content">
    <div className="welcome-row"><div><span className="eyebrow">{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</span><h1>Your content,<br className="mobile-break"/> at a glance<span className="accent-dot">.</span></h1><p>A live view of your publishing workspace.</p></div><button className="button button-primary" onClick={() => setPage('create')}><Plus size={17}/> Create a post</button></div>
    {error && <div className="inline-notice wide-notice" role="alert">{error} <button className="text-button" onClick={() => window.location.reload()}>Retry</button></div>}
    <div className="stat-grid">
      <StatCard label="Videos in library" value={loading ? '…' : mediaItems.length} note={loading ? 'Loading R2 storage' : (stats.media?.storage ? formatBytes(stats.media.storage.used_bytes) + ' used in R2' : 'Stored in your media library')} icon={FileVideo2}/>
      <StatCard label="Published posts" value={loading ? '…' : historyItems.filter(post => post.status === 'published' || (post.platforms || []).some(p => p.job?.status === 'published')).length} note={loading ? 'Loading publishing history' : 'Saved publishing records'} icon={Activity} accent="warm"/>
      <StatCard label="Connected channels" value={loading ? '…' : accounts.length + ' / 3'} note={loading ? 'Checking connections' : 'Active social accounts'} icon={Link2}/>
      <StatCard label="Drafts" value={loading ? '…' : drafts} note="Saved on this device" icon={Clock3}/>
    </div>
    <div className="dashboard-grid">
      <section className="panel getting-started"><div className="panel-heading"><div><span className="eyebrow">YOUR WORKSPACE PROGRESS</span><h2>{complete === 3 ? 'Your workspace is ready.' : 'Keep building your workspace.'}</h2></div><span className="step-count">{loading ? '…' : complete + ' of 3'}</span></div><div className="progress-track"><span style={{width:(complete/3*100)+'%'}}/></div>
        <div className="setup-step"><span className="step-number">01</span><div><b>{steps[0] ? 'Channel connected' : 'Connect a channel'}</b><p>{steps[0] ? accounts.length + ' active connection(s).' : 'Choose where you want your videos to go.'}</p></div><button onClick={() => setPage('accounts')}>{steps[0] ? 'Manage' : 'Connect'} <ArrowRight size={14}/></button></div>
        <div className="setup-step"><span className="step-number">02</span><div><b>{steps[1] ? 'Video added' : 'Add your first video'}</b><p>{steps[1] ? mediaItems.length + ' video(s) stored in R2.' : 'Upload a video to your private media library.'}</p></div><button onClick={() => setPage(steps[1] ? 'library' : 'create')}>{steps[1] ? 'View library' : 'Upload'} <ArrowRight size={14}/></button></div>
        <div className="setup-step"><span className="step-number">03</span><div><b>{steps[2] ? 'Post activity found' : 'Prepare your first post'}</b><p>{steps[2] ? 'Your saved post activity is available.' : 'Customize the details for each platform.'}</p></div><button onClick={() => setPage(steps[2] ? 'history' : 'create')}>{steps[2] ? 'View history' : 'Get started'} <ArrowRight size={14}/></button></div>
      </section>
      <section className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">WHAT'S HAPPENING</span><h2>Recent activity</h2></div><button className="text-button" onClick={() => setPage('history')}>View all <ArrowRight size={14}/></button></div>
        {loading ? <div className="empty-activity"><div className="loading-orbit"/><b>Loading activity…</b><p>Checking your recent publishing records.</p></div> : recent.length ? <div className="overview-recent-list">{recent.map(post => <article className="overview-recent-card" key={post.id}>
          <div className="overview-recent-card-top"><div className="overview-recent-file"><span className="overview-file-icon"><FileVideo2 size={16}/></span><div><b title={post.media?.filename || 'Video post'}>{post.media?.filename || 'Video post'}</b><small>{fmtDate(post.published_at || post.created_at)}</small></div></div><span className={'history-status status-' + (post.status || 'unknown')}>{(post.status || 'saved').replace(/_/g,' ')}</span></div>
          <div className="overview-platform-chips">{(post.platforms || []).length ? post.platforms.map(platform => {const Icon=platforms.find(item=>item.id===platform.platform)?.icon || Film;return <span className="overview-platform-chip" key={platform.id}><Icon size={12}/>{platform.platform}</span>;}) : <span className="overview-platform-chip"><Film size={12}/>Post record</span>}</div>
          <div className="overview-recent-card-foot"><span>{(post.platforms || []).length} platform {(post.platforms || []).length === 1 ? 'destination' : 'destinations'}</span><button className="text-button" onClick={() => setPage('history')}>View details <ArrowRight size={12}/></button></div>
        </article>)}</div> : <div className="empty-activity"><div className="activity-art"><div className="activity-orbit"/><Clock3 size={24}/></div><b>It's quiet in here.</b><p>Your publishing activity will show up here once a post has been saved.</p></div>}
      </section>
    </div>
    <div className="bottom-note"><Sparkles size={15}/><span>{loading ? 'Syncing your workspace data…' : 'Overview is connected to your R2 storage, publishing records and social account connections.'}</span><button onClick={() => setPage('library')}>View media <ArrowRight size={13}/></button></div>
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
  const [youtubeTags, setYoutubeTags] = useState([]);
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
      }));
    } catch (error) {
      console.error('Could not save the composer draft:', error);
    }
  }, [draftReady, draftKey, title, caption, instagramCaption, facebookCaption, selected, privacyStatus, youtubeMadeForKids, youtubeSyntheticMedia, youtubePaidPromotion, instagramReelType, instagramShareToFeed, instagramGraduationStrategy, uploadedMediaId, file]);

  const requestPublish = () => {
    if (selected.length === 1 && selected[0] === 'instagram') {
      setShowInstagramReelPrompt(true);
      return;
    }
    publishSelectedChannels('normal');
  };
  const publishSelectedChannels = async (reelType = 'normal') => {
    if (!file) { setPublishMessage('Choose a video before publishing.'); return; }
    if (!selected.length) { setPublishMessage('Select at least one destination.'); return; }
    const publishFile = processedFile || file;
    setPublishing(true); setPublishMessage('Preparing your video…'); setPublishedUrl('');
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
      const outcomes = []; let firstUrl = '';
      for (const platform of selected) {
        const account = availableAccounts.find(item => item.platform === platform && item.status === 'connected');
        if (!account) { outcomes.push(platform + ': skipped (connect an account first)'); continue; }
        const route = platform === 'youtube' ? '/api/youtube/publish' : platform === 'instagram' ? '/api/instagram/reels/publish' : '/api/facebook/page-reels/publish';
        const body = platform === 'youtube' ? { media_id: mediaId, connected_account_id: account.id, title: cleanTitle, description: caption, tags: youtubeTags, privacy_status: privacyStatus, selfDeclaredMadeForKids: youtubeMadeForKids, youtubeSyntheticMediaMode: youtubeSyntheticMedia, containsSyntheticMedia: youtubeSyntheticMedia === 'ask' ? null : youtubeSyntheticMedia === 'yes', paidProductPlacementDetails: { hasPaidProductPlacement: youtubePaidPromotion } } : platform === 'instagram' ? { media_id: mediaId, connected_account_id: account.id, caption: instagramCaption, share_to_feed: instagramShareToFeed, reel_type: reelType } : { media_id: mediaId, connected_account_id: account.id, title: cleanTitle, caption: facebookCaption };
        setPublishMessage('Publishing to ' + (platform === 'instagram' ? 'Instagram Reels' : platform === 'facebook' ? 'Facebook Page Reels' : 'YouTube') + '…');
        const response = await fetch(apiBase + route, { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) outcomes.push(platform + ': failed — ' + (result.message || result.error || 'publishing failed'));
        else { outcomes.push(platform + ': published'); if (result.url && !firstUrl) firstUrl = result.url; }
      }
      setPublishedUrl(firstUrl);
      setPublishMessage(outcomes.join(' · '));

      // Keep the draft available unless every selected destination confirms success.
      // A video upload alone is not a completed post.
      const allDestinationsPublished = outcomes.length === selected.length
        && outcomes.every(outcome => outcome.endsWith(': published'));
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
        setCaption('');
        setInstagramCaption('');
        setFacebookCaption('');
        setSelected(['instagram', 'youtube']);
        setDraftReady(true);
      }
    } catch (error) { setPublishMessage(error.message || 'Publishing failed. Please try again.'); }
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
  return <div className="page-content create-page">
    <div className="page-intro"><div><span className="eyebrow">THE COMPOSER</span><h1>Make a new post<span className="accent-dot">.</span></h1><p>One video, with room to make every platform feel native.</p></div><span className="draft-pill"><span/> AUTO-SAVED DRAFT</span></div>
    <div className="composer-layout"><div className="composer-main">
      <section className="panel composer-section"><div className="section-title"><span className="section-index">01</span><div><h3>Your video</h3><p>Start with the piece of content you want to share.</p></div></div>
        <div className={`upload-zone ${file ? 'has-file' : 'empty-upload-zone'}`}>
          <input id="post-video-input" className="video-file-input" type="file" accept="video/*" onChange={onFile}/>
          {file ? <><div className="file-symbol"><FileVideo2 size={23}/></div><div className="file-details"><b title={file.name}>{file.name}</b><small>{(file.size / 1024 / 1024).toFixed(1)} MB · Ready to publish</small></div><label className="replace-file" htmlFor="post-video-input"><Upload size={13}/> Replace video</label></> : <><div className="upload-symbol"><CloudUpload size={24}/></div><b>Choose a video to get started</b><span>MP4, MOV and other supported video files</span><label className="choose-video-button" htmlFor="post-video-input"><Upload size={14}/> Browse files</label><small>Choose a video from your device. You can replace it anytime.</small></>}
        </div>
        {previewUrl && <video className="local-video" src={previewUrl} controls/>}
        {processedPreviewUrl && <div className="processed-preview"><div><b>ADAPTED PREVIEW</b><span>Separate publishing copy</span></div><video className="local-video" src={processedPreviewUrl} controls/></div>}
        {videoInfo && <div className="video-editor">
          <div className="video-editor-heading"><b>VIDEO ADAPTATION</b><span>Creates a separate 9:16 publishing copy</span></div>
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
          <div className="video-editor-actions">
            <button className="button button-primary" type="button" onClick={prepareAdaptedVideo} disabled={processingVideo || (adaptMode === 'original' && rotation === 0)}>
              {processingVideo ? 'Rendering video…' : processedFile ? 'Render again' : 'Create adapted copy'}
            </button>
            <button className="button button-quiet" type="button" onClick={resetVideoAdaptation} disabled={processingVideo}>Reset</button>
          </div>
          {processedFile && <div className="inline-notice"><ShieldCheck size={15}/><span>Adapted copy ready ({(processedFile.size / 1024 / 1024).toFixed(1)} MB). Publishing uses this copy; the original remains saved.</span></div>}
        </div>}
        {videoInfo && <div className="video-analysis">
          <div><span>VIDEO DETAILS</span><b>{videoInfo.width} × {videoInfo.height}</b><small>{formatVideoDuration(videoInfo.duration)} · {videoInfo.orientation}</small></div>
          <div><span>YOUTUBE FORMAT</span><b>{videoInfo.orientation === 'landscape' || videoInfo.duration > 180 ? 'Regular video recommended' : 'Shorts eligible format'}</b><small>{videoInfo.orientation === 'landscape' ? 'A vertical version would need adapting first.' : videoInfo.duration > 180 ? 'This video is longer than the current Shorts duration limit.' : 'YouTube makes the final Shorts classification.'}</small></div>
          <div><span>REELS FORMAT</span><b>{videoInfo.orientation === 'portrait' ? 'Vertical source detected' : '9:16 adaptation recommended'}</b><small>The original file stays unchanged.</small></div>
        </div>}
      </section>
      <section className="panel composer-section content-section"><div className="section-title content-section-title"><span className="section-index">02</span><div><h3>Content studio</h3><p>Create and edit platform-specific content.</p></div></div>
        <div className="destination-inline"><div className="destination-inline-label"><b>Publish to</b><span>{selected.length} selected</span></div>
          <div className="destination-picker" role="group" aria-label="Choose publishing destinations">{platforms.map(p => { const connected = connectedAccounts.some(item => item.platform === p.id && item.status === "connected"); return <button type="button" key={p.id} className={`destination-icon-button ${p.tone} ${selected.includes(p.id) ? 'selected' : ''}`} onClick={() => toggle(p.id)} aria-pressed={selected.includes(p.id)} aria-label={`${p.name}, ${selected.includes(p.id) ? 'selected' : 'not selected'}`} title={`${p.name} · ${connected ? 'Connected' : 'Not connected'} · ${selected.includes(p.id) ? 'Selected' : 'Not selected'}`}><p.icon size={19}/><span className="destination-selected-mark">{selected.includes(p.id) && <Check size={11}/>}</span></button>; })}</div>
          <div className="destination-connection-row">{accountsLoading ? <span className="connection-summary">Checking channels…</span> : platforms.map(p => { const connected = connectedAccounts.some(item => item.platform === p.id && item.status === "connected"); return <span className={`connection-summary ${connected ? 'is-connected' : ''}`} key={p.id}><i/>{p.name}</span>; })}</div>
        </div>
        <div className="ai-generator">
          <div className="video-editor-heading"><b><Sparkles size={15}/> CONTENT STUDIO</b><span>One idea, tailored for every platform.</span></div>
          <label className="ai-video-toggle"><input type="checkbox" checked={analyseVideoWithGemini} onChange={e => setAnalyseVideoWithGemini(e.target.checked)}/> Analyse the uploaded video with Gemini</label>
          <small className="ai-mode-hint">{analyseVideoWithGemini ? 'Video analysis is on. Gemini can use the video and its audio.' : 'Video analysis is off. Generate from your Wispr Flow notes and other details only.'}</small>
          <label className="field-label">What should the AI know? <span>OPTIONAL</span><textarea rows="3" value={voiceDescription} onChange={e => setVoiceDescription(e.target.value)} placeholder="Use Wispr Flow to describe what is happening, the context, product, or message in the video."/></label>
          <label className="field-label">Target audience <span>OPTIONAL</span><input value={targetAudience} onChange={e => setTargetAudience(e.target.value)} placeholder="e.g. beginner creators, food lovers, students"/></label>
          <label className="field-label">Writing style<select value={writingTone} onChange={e => setWritingTone(e.target.value)}><option value="natural">Natural and conversational</option><option value="energetic">Energetic and engaging</option><option value="professional">Professional and informative</option><option value="playful">Playful and witty</option><option value="educational">Educational and clear</option></select></label>
          <button className="button button-primary" type="button" onClick={generateWithGemini} disabled={aiGenerating || (!voiceDescription.trim() && (!file || !analyseVideoWithGemini))}>{aiGenerating ? 'Creating your content…' : 'Generate platform content'} <WandSparkles size={15}/></button>
          <small className="publish-disclaimer">Hashtags are selected for content relevance, audience and platform fit. They are not verified live trends. When video analysis is on, the video is sent to Google Gemini; Google's free-tier data-use terms apply. Turn analysis off to use your notes only. If Gemini is unavailable, PostCircuit may use its text-only fallback when notes are provided.</small>
          {aiMessage && <div className="inline-notice publish-feedback" role="status">{aiMessage}</div>}
          <div className="ai-results">
            {aiResults && <div className="ai-summary"><b>{aiProvider === 'cloudflare-workers-ai' ? 'Text-only generation' : 'Content strategy'}</b><p>{aiResults.video_summary || 'Content prepared from your input.'}</p>{aiProvider === 'cloudflare-workers-ai' && <small>Created from your notes only — the video itself was not analysed.</small>}</div>}
            <div className="platform-content-tabs" role="tablist" aria-label="Platform content">
              <button type="button" role="tab" aria-selected={activeContentTab === 'instagram'} className={activeContentTab === 'instagram' ? 'active' : ''} onClick={() => setActiveContentTab('instagram')}><Instagram size={15}/> Instagram</button>
              <button type="button" role="tab" aria-selected={activeContentTab === 'youtube'} className={activeContentTab === 'youtube' ? 'active' : ''} onClick={() => setActiveContentTab('youtube')}><Youtube size={15}/> YouTube</button>
              <button type="button" role="tab" aria-selected={activeContentTab === 'facebook'} className={activeContentTab === 'facebook' ? 'active' : ''} onClick={() => setActiveContentTab('facebook')}><Facebook size={15}/> Facebook</button>
            </div>
            <div className="platform-content-panel" role="tabpanel">
              {activeContentTab === 'youtube' ? <><div className="platform-panel-heading"><b>YouTube</b><span>Video title + description</span></div><label className="field-label">Video title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Write a searchable YouTube title"/></label><label className="field-label">Description + hashtags<textarea rows="7" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Your YouTube description and hashtags..."/></label><small className="platform-tags">Search tags: {youtubeTags.join(', ') || 'No extra tags generated'}</small></> :
              activeContentTab === 'instagram' ? <><div className="platform-panel-heading"><b>Instagram Reel</b><span>Caption + hashtags</span></div><label className="field-label">Reel caption<textarea rows="7" value={instagramCaption} onChange={e => setInstagramCaption(e.target.value)} placeholder="Your Instagram Reel caption and hashtags..."/></label></> :
              <><div className="platform-panel-heading"><b>Facebook</b><span>Post caption + hashtags</span></div><label className="field-label">Post caption<textarea rows="7" value={facebookCaption} onChange={e => setFacebookCaption(e.target.value)} placeholder="Your Facebook post caption and hashtags..."/></label></>}
              {aiResults && <button className="text-button" type="button" onClick={() => applyAiVersion(activeContentTab)}>Reapply generated version</button>}
            </div>
          </div>
        </div>
        <div className="composer-footer"><span>{(activeContentTab === 'youtube' ? caption : activeContentTab === 'instagram' ? instagramCaption : facebookCaption).length} characters in this platform draft</span></div>
      </section>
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
    <aside className="composer-aside"><section className="panel preview-panel"><div className="panel-heading"><div><span className="eyebrow">LIVE COMPOSER</span><h3>Post preview</h3></div><span className="preview-tag">PREVIEW</span></div><div className="phone-frame"><div className="phone-top"><span/><span/></div><div className="phone-media">{previewUrl ? <video src={previewUrl} muted/> : <div className="phone-placeholder"><Film size={27}/><span>Your video<br/>will appear here</span></div>}</div><div className="phone-copy"><b>{title || 'Your post title'}</b><p>{caption || 'Your caption will appear here as you write it.'}</p><small>{selected.length} destination{selected.length === 1 ? '' : 's'} selected</small></div></div><div className="preview-platforms">{selected.length ? selected.map(id => { const p = platforms.find(x => x.id === id); return <span key={id}><p.icon size={14}/>{p.name}</span>; }) : <small>No destinations selected</small>}</div></section>
      <section className="panel publish-panel"><div className="publish-status"><span className="status-dot"/> MULTI-CHANNEL WORKFLOW</div><b>One video. Separate channel results.</b><p>Publish videos to your connected YouTube channel, Instagram Professional account as Reels, and Facebook Page Reels. Each destination reports its own result. YouTube uploads are public by default.</p><div className="publishing-settings-group"><div className="publishing-settings-heading"><b>Publishing settings</b><span>Changes apply to this post only.</span></div>{selected.includes('youtube') && <div className="publishing-platform-settings"><div className="platform-panel-heading"><b><Youtube size={14}/> YouTube</b><span>Post-specific options</span></div><label className="field-label">Visibility<select value={privacyStatus} onChange={e => setPrivacyStatus(e.target.value)}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label><label className="settings-toggle"><input type="checkbox" checked={youtubeMadeForKids} onChange={e => setYoutubeMadeForKids(e.target.checked)}/> Made for kids</label><label className="field-label">Realistic altered or synthetic content<select value={youtubeSyntheticMedia} onChange={e => setYoutubeSyntheticMedia(e.target.value)}><option value="ask">Ask me when relevant</option><option value="yes">Yes</option><option value="no">No</option></select></label><label className="settings-toggle"><input type="checkbox" checked={youtubePaidPromotion} onChange={e => setYoutubePaidPromotion(e.target.checked)}/> Includes paid promotion</label></div>}{selected.includes('instagram') && <div className="publishing-platform-settings"><div className="platform-panel-heading"><b><Instagram size={14}/> Instagram</b><span>Reel options</span></div><p className="settings-help-copy">You'll choose Normal Reel or Trial Reel each time you publish.</p><label className="settings-toggle"><input type="checkbox" checked={instagramShareToFeed} onChange={e => setInstagramShareToFeed(e.target.checked)}/> Also share to feed</label></div>}{selected.includes('facebook') && <div className="publishing-platform-settings"><div className="platform-panel-heading"><b><Facebook size={14}/> Facebook</b><span>Destination</span></div><p className="settings-help-copy">Choose from your connected Facebook Pages when reviewing destinations. Page selection remains tied to your connected channel.</p></div>}</div><button className="button button-primary full-button" onClick={requestPublish} disabled={publishing || processingVideo || !file || !selected.length}>{publishing ? 'Publishing…' : 'Publish selected channels'} <ArrowRight size={15}/></button><button className="button button-quiet full-button" onClick={() => setPage('accounts')}>Manage channels</button>{publishMessage && <div className="inline-notice publish-feedback" role="status">{publishMessage}</div>}{publishedUrl && <a className="text-button published-link" href={publishedUrl} target="_blank" rel="noreferrer">Open published video <ArrowRight size={14}/></a>}<small className="publish-disclaimer">Only selected channels with connected accounts are attempted. Instagram publishes as a Reel; Facebook publishes as a Page Reel. Review each platform's result above.</small></section></aside></div>
  </div>;
}

function Accounts({ setPage, focusPlatform, user }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState('');
  const [message, setMessage] = useState('');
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
    instagram_connected: 'Your Instagram Professional account is connected.',
    instagram_denied: 'Instagram authorization was cancelled.',
    instagram_no_accounts: 'No Instagram account was assigned to this business login. Check that your Instagram account is added as a business asset and try again.',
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
    facebook_no_publishable_pages: 'Your Facebook login succeeded, but no Page with content-creation permission was available. Review the Page access settings and reconnect.',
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
      setMessage(connectionMessages[result] || 'The connection flow returned an unknown result.');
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
        if (active) setAccounts(resultData.accounts || []);
      } catch {
        // Preserve the more useful OAuth callback result when the account-list request also fails.
        if (active && !result) setMessage('Could not load connected channels. You can still try connecting YouTube.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const connectInstagram = async () => {
    setMessage('');
    setConnecting('instagram');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Sign in again.');
      const response = await fetch(apiBase + '/oauth/instagram/start', {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: 'Bearer ' + data.session.access_token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.authorization_url) {
        if (result.error === 'instagram_oauth_not_configured') throw new Error('Instagram publishing is not configured on the server yet. Add the Meta app credentials and configuration ID to Cloudflare first.');
        if (result.error === 'unauthorized') throw new Error('Your session expired. Sign in again.');
        throw new Error('Could not start the secure Instagram connection flow.');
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
        if (result.error === 'facebook_oauth_not_configured') throw new Error('Facebook connection is not configured on the server yet.');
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

  return <div className="page-content"><div className="page-intro"><div><span className="eyebrow">CHANNEL CONNECTIONS</span><h1>Your channels<span className="accent-dot">.</span></h1><p>Connect each platform with your own account. Nothing is shared between workspaces.</p></div></div>
    {message && <div className="inline-notice wide-notice" role="status"><ShieldCheck size={16}/><span>{message}</span></div>}
    <div className="account-grid">{platforms.filter(p => !focusPlatform || p.id === focusPlatform).map(p => {
      const connected = accounts.find(account => account.platform === p.id && account.status === 'connected');
      return <section className="panel account-card" key={p.id}><div className="account-card-top"><span className={`platform-icon large ${p.tone}`}><p.icon size={20}/></span><span className={connected ? 'connected-label' : 'not-connected'}><i/> {connected ? 'CONNECTED' : 'NOT CONNECTED'}</span></div><h3>{p.name}</h3><p>{p.id === 'instagram' ? 'Publish Reels from an eligible Instagram Professional account.' : p.id === 'youtube' ? 'Publish videos and Shorts to your connected YouTube channel.' : 'Sign in with your personal Facebook account. Automatic publishing is available for Pages you manage; personal-profile publishing is not supported by Meta’s current API.'}</p>
        {connected ? <div className="account-requirement"><b>{connected.display_name || 'Connected channel'}</b>{connected.username ? <span> · {connected.username}</span> : null}</div> : <div className="account-requirement">{p.id === 'instagram' ? 'Professional account required' : p.id === 'youtube' ? 'Google account authorization' : 'Personal login allowed · Page required to publish'}</div>}
        {p.id === 'youtube' ? <button className="button button-outline full-button" onClick={connectYouTube} disabled={!!connecting}>{connecting === 'youtube' ? 'Opening Google…' : connected ? 'Reconnect YouTube' : 'Connect YouTube'} <ArrowRight size={14}/></button> : p.id === 'instagram' ? <button className="button button-outline full-button" onClick={connectInstagram} disabled={!!connecting}>{connecting === 'instagram' ? 'Opening Instagram…' : connected ? 'Reconnect Instagram' : 'Connect Instagram'} <ArrowRight size={14}/></button> : <button className="button button-outline full-button" onClick={connectFacebook} disabled={!!connecting}>{connecting === "facebook" ? "Opening Facebook…" : connected ? "Reconnect Facebook" : "Connect Facebook"} <ArrowRight size={14}/></button>}
      </section>;
    })}</div>
    {loading && <div className="inline-notice wide-notice">Checking your connected channels…</div>}
    {focusPlatform && <section className="panel publishing-defaults-card channel-settings-card">
      <div className="panel-heading"><div><span className="eyebrow">CHANNEL PREFERENCES</span><h2>{focusPlatform === 'youtube' ? 'YouTube settings' : focusPlatform === 'instagram' ? 'Instagram settings' : 'Facebook settings'}</h2><p>Saved defaults for this channel. You can override applicable options when preparing an individual post.</p></div><span className="settings-muted-label">PER ACCOUNT</span></div>
      {loadingChannelDefaults ? <p className="settings-help-copy">Loading your saved preferences…</p> : <>
        {focusPlatform === 'youtube' && <div className="publishing-default-platform channel-settings-fields">
          <label className="field-label">Default visibility<select value={channelDefaults.youtube_visibility} onChange={e => updateChannelDefault('youtube_visibility', e.target.value)}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label>
          <label className="settings-toggle"><input type="checkbox" checked={channelDefaults.youtube_made_for_kids} onChange={e => updateChannelDefault('youtube_made_for_kids', e.target.checked)}/> Made for kids</label>
          <label className="field-label">Realistic altered or synthetic content<select value={channelDefaults.youtube_synthetic_media_mode} onChange={e => updateChannelDefault('youtube_synthetic_media_mode', e.target.value)}><option value="ask">Ask me when relevant</option><option value="yes">Yes</option><option value="no">No</option></select></label>
          <label className="settings-toggle"><input type="checkbox" checked={channelDefaults.youtube_paid_promotion} onChange={e => updateChannelDefault('youtube_paid_promotion', e.target.checked)}/> Includes paid promotion</label>
        </div>}
        {focusPlatform === 'instagram' && <div className="publishing-default-platform channel-settings-fields">
          <label className="settings-toggle"><input type="checkbox" checked={channelDefaults.instagram_share_to_feed} onChange={e => updateChannelDefault('instagram_share_to_feed', e.target.checked)}/> Share Reels to feed by default</label>
          <p className="settings-help-copy">You'll choose Normal Reel or Trial Reel each time you publish to Instagram.</p>
        </div>}
        {focusPlatform === 'facebook' && <div className="publishing-default-platform channel-settings-fields">
          <p className="settings-help-copy">Choose the connected Facebook Page for each post in the composer. Page destinations are not saved as a single default.</p>
        </div>}
        {focusPlatform !== 'facebook' && <div className="publishing-defaults-actions"><span className="settings-help-copy">These preferences are saved to your account.</span><button className="button button-primary" onClick={saveChannelDefaults} disabled={savingChannelDefaults || !user?.id}>{savingChannelDefaults ? 'Saving…' : 'Save channel settings'}</button></div>}
      </>}
      {channelSettingsMessage && <div className="inline-notice publish-feedback" role="status">{channelSettingsMessage}</div>}
    </section>}
    <section className="panel account-help"><div><span className="eyebrow">BEFORE YOU CONNECT</span><h2>Keep your accounts in your control.</h2><p>PostCircuit requests the permissions needed to publish and read basic channel details. You authorize directly with Google and can revoke access later.</p></div><div className="security-points"><span><Check size={15}/> Separate account connections</span><span><Check size={15}/> Encrypted tokens on the server</span><span><Check size={15}/> Your platform passwords are never shared with PostCircuit</span></div></section>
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

function MediaLibrary({ setPage }) {
  const { apiBase, getHeaders } = useApiSession();
  const [media, setMedia] = useState([]);
  const [storage, setStorage] = useState(null);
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
    } catch (err) { setError(err.message || 'Could not load your media library.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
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
  const used = Number(storage?.used_bytes || 0);
  const limit = Number(storage?.limit_bytes || 10 * 1024 * 1024 * 1024);
  const percent = Math.min(100, limit ? used / limit * 100 : 0);
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">PRIVATE VIDEO STORAGE</span><h1>Media library<span className="accent-dot">.</span></h1><p>Your uploaded videos, stored in your private PostCircuit R2 bucket.</p></div><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Upload video</button></div>
    <section className="panel media-storage-panel">
      <div className="media-storage-top"><div><span className="eyebrow">SHARED R2 STORAGE</span><h2>{formatBytes(used)} <small>of {formatBytes(limit)} used</small></h2><p>Storage is shared across PostCircuit workspaces. Deleting a video releases its space for future uploads.</p></div><div className="storage-usage-number">{percent.toFixed(1)}<small>% used</small></div></div>
      <div className="storage-meter-track"><span style={{ width: percent + '%' }}/></div>
      <div className="storage-meter-labels"><span>{storage ? (storage.object_count + ' objects in bucket') : 'Storage usage unavailable'}</span><b>{formatBytes(Math.max(0, limit - used))} available</b></div>
    </section>
    {error && <div className="inline-notice wide-notice" role="alert">{error}</div>}
    <div className="media-library-heading"><div><h2>Your videos</h2><p>{media.length} stored video{media.length === 1 ? '' : 's'} in your library</p></div><button className="button button-outline" onClick={load} disabled={loading}><Activity size={14}/> Refresh</button></div>
    {loading ? <section className="panel library-empty"><div className="loading-orbit"/><h3>Loading your R2 library…</h3><p>Checking your saved videos and bucket usage.</p></section> :
      media.length ? <div className="media-library-grid">{media.map(item => <article className="panel media-library-item" key={item.id}><div className="media-file-icon"><FileVideo2 size={23}/></div><div className="media-file-info"><h3 title={item.filename}>{item.filename}</h3><p>{formatBytes(item.size_bytes)} · {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Upload date unavailable'}</p><span className="media-ready-label"><i/> Stored in R2</span></div><button className="icon-button media-delete" title="Remove from media library" aria-label={'Remove ' + item.filename + ' from media library'} onClick={() => remove(item)} disabled={deleting === item.id}>{deleting === item.id ? '…' : <X size={16}/>}</button></article>)}</div> :
      <section className="panel library-empty"><div className="empty-graphic"><Film size={27}/></div><h3>Your media library is empty.</h3><p>Upload a video from Create post. It will appear here once safely stored in R2.</p><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Upload your first video</button></section>}
  </div>;
}

function PublishingHistory({ setPage }) {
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
  const statusLabel = status => ({ published: 'Published', failed: 'Failed', uploading: 'Uploading', processing: 'Processing', publishing: 'Publishing', queued: 'Queued' }[status] || status || 'Unknown');
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">PUBLISHING ACTIVITY</span><h1>Publishing history<span className="accent-dot">.</span></h1><p>Every saved post and its individual platform result.</p></div><button className="button button-outline" onClick={load} disabled={loading}><Activity size={14}/> Refresh</button></div>
    {error && <div className="inline-notice wide-notice" role="alert">{error}</div>}
    {loading ? <section className="panel library-empty"><div className="loading-orbit"/><h3>Loading publishing history…</h3><p>Collecting your publishing records.</p></section> :
      history.length ? <div className="publishing-history-list">{history.map(post => <article className="panel history-post" key={post.id}><div className="history-post-heading"><div><span className="eyebrow">POST · {post.id.slice(0, 8)}</span><h3>{post.media?.filename || 'Video post'}</h3><p>{post.published_at ? 'Published ' + new Date(post.published_at).toLocaleString() : 'Created ' + new Date(post.created_at).toLocaleString()}</p></div><span className={'history-status status-' + (post.status || 'unknown')}>{statusLabel(post.status)}</span></div><div className="history-platform-list">{post.platforms.map(platform => {const Icon = platforms.find(item => item.id === platform.platform)?.icon || Film;const job=platform.job || {};return <div className="history-platform-row" key={platform.id}><span className={'platform-icon ' + (platform.platform || '')}><Icon size={16}/></span><div className="history-platform-copy"><b>{platform.platform.charAt(0).toUpperCase()+platform.platform.slice(1)}</b><span>{platform.title || platform.caption || 'Platform post'}</span>{job.error_message && <small>{job.error_message}</small>}</div><span className={'history-status status-' + (job.status || post.status || 'unknown')}>{statusLabel(job.status || post.status)}</span>{job.provider_post_url && <a className="text-button" href={job.provider_post_url} target="_blank" rel="noreferrer">Open <ArrowRight size={13}/></a>}</div>;})}</div></article>)}</div> :
      <section className="panel library-empty"><div className="empty-graphic"><Clock3 size={27}/></div><h3>No publishing history yet.</h3><p>Once a post is published, its platform results will appear here.</p><button className="button button-primary" onClick={() => setPage('create')}><Plus size={15}/> Create a post</button></section>}
  </div>;
}

function EmptyPage({ type, setPage }) {
  const copy = type === 'library' ? ['MEDIA LIBRARY','Your video library.','Videos you upload will be organized here, ready to use in a post.','Upload a video','create'] : ['PUBLISHING HISTORY','Your publishing timeline.','Every platform result will appear here, with separate statuses and retry controls.','Create your first post','create'];
  return <div className="page-content"><div className="page-intro"><div><span className="eyebrow">{copy[0]}</span><h1>{copy[1]}<span className="accent-dot">.</span></h1><p>{copy[2]}</p></div></div><section className="panel large-empty"><div className="empty-graphic"><div/><Film size={27}/></div><h3>Nothing here just yet.</h3><p>Your workspace is ready for its first video.</p><button className="button button-primary" onClick={() => setPage(copy[4])}><Plus size={16}/>{copy[3]}</button></section></div>;
}


function TermsAndStorage() {
  return <div className="page-content">
    <div className="page-intro"><div><span className="eyebrow">WORKSPACE POLICY</span><h1>Terms & storage<span className="accent-dot">.</span></h1><p>How PostCircuit handles videos, shared storage and deletion requests.</p></div></div>
    <section className="panel storage-policy-hero">
      <div><span className="eyebrow">SHARED R2 STORAGE POOL</span><h2>10 GB application limit</h2><p>PostCircuit will enforce a shared 10 GB active-storage cap across all users, This is an application limit, not a guarantee about Cloudflare billing or plan allowances.</p></div>
      <div className="storage-meter"><div className="storage-meter-track"><span/></div><div className="storage-meter-labels"><span>Usage tracking will appear here</span><b>10 GB max</b></div></div>
    </section>
    <div className="policy-grid">
      <section className="panel policy-card"><h3>1. Shared storage</h3><p>All PostCircuit users share the same storage pool in the owner's private Cloudflare R2 bucket. The application will check available capacity before accepting an upload. Uploads may be paused when the shared limit is reached.</p></section>
      <section className="panel policy-card"><h3>2. Your files and ownership</h3><p>Each video is associated with the account that uploaded it. Other users and administrators must not access or remove another user's files without the required authorization.</p></section>
      <section className="panel policy-card"><h3>3. Deleting videos</h3><p>You can request deletion of videos you own. An administrator may delete another user's video only after that user grants permission. A confirmed deletion removes the video object from R2 and its metadata from PostCircuit's database. Deleted files cannot be restored from PostCircuit.</p></section>
      <section className="panel policy-card"><h3>4. Storage is released after deletion</h3><p>Once deletion is confirmed in both storage and the database, the file's occupied space is returned to the shared pool. Failed or incomplete deletions must be flagged for retry rather than reported as complete.</p></section>
      <section className="panel policy-card"><h3>5. Service providers</h3><p>PostCircuit uses Supabase for authentication and database records, and Cloudflare for application hosting and private video storage. These providers process data under their own terms and privacy policies.</p></section>
      <section className="panel policy-card"><h3>6. Early-access service</h3><p>PostCircuit is currently an early-access tool for a small group. Uploading, deletion, account connections and publishing features may be introduced progressively. An on-screen preview is not confirmation that an external platform has published a post.</p></section>
      <section className="panel policy-card"><h3>7. Responsible use</h3><p>Only upload content you have the right to store and publish. Do not upload unlawful, harmful or infringing material, and do not attempt to access another user's account or files.</p></section>
      <section className="panel policy-card"><h3>8. Policy updates</h3><p>These early-access terms may change as PostCircuit develops. Material changes should be shown in the app before they take effect.</p></section>
    </div>
    <div className="inline-notice wide-notice"><ShieldCheck size={16}/><span>This is an in-app early-access policy draft, not legal advice or a substitute for a reviewed privacy policy and formal terms before public launch.</span></div>
  </div>;
}

function Settings({ user }) {
  const displayName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.user_metadata?.user_name || (user?.email ? user.email.split('@')[0] : 'PostCircuit user');
  const avatarText = displayName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  return <div className="page-content settings-page">
    <div className="page-intro"><div><span className="eyebrow">PREFERENCES</span><h1>Workspace settings<span className="accent-dot">.</span></h1><p>Your profile and account controls.</p></div><span className="draft-pill"><span/> SIGNED IN</span></div>
    <section className="panel profile-settings-card">
      <div className="profile-settings-head"><div className="profile-large-avatar">{avatarText || 'U'}</div><div><span className="eyebrow">WORKSPACE PROFILE</span><h2>{displayName}</h2><p>{user?.email || 'No email available'}</p></div><span className="connected-label"><i/> ACCOUNT ACTIVE</span></div>
      <div className="profile-detail-grid"><div><span>WORKSPACE</span><b>Personal workspace</b></div><div><span>ACCOUNT EMAIL</span><b>{user?.email || 'Not available'}</b></div><div><span>AUTHENTICATION</span><b>{user?.app_metadata?.provider === 'google' ? 'Google sign-in' : 'Secure sign-in active'}</b></div><div><span>PROFILE STATUS</span><b>{user?.id ? 'Connected' : 'Not available'}</b></div></div>
    </section>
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
    <nav className="legal-nav"><a className="legal-brand" href="/"><img src="/postcircuit-mark.svg" alt=""/> postcircuit</a><a href="/">Back to PostCircuit <ArrowRight size={14}/></a></nav>
    <article className="legal-content">
      <div className="eyebrow">POSTCIRCUIT · BY CREOVIS</div>
      <h1>{title}<span className="accent-dot">.</span></h1>
      <p className="legal-updated">Effective date: 13 December 2026 · Last updated: 13 December 2026</p>
      {privacy ? <>
        <p>PostCircuit is a publishing workflow product operated by CREOVIS. This policy explains how PostCircuit handles information when you use the service at postcircuit.creovis.co.</p>
        <h2>1. Information we collect and process</h2>
        <p><b>Account information.</b> When you sign in with Google through Supabase Authentication, we receive account information made available by the sign-in flow, such as your email address, user identifier and basic profile details.</p>
        <p><b>Connected YouTube account information.</b> If you choose to connect YouTube, we process the channel information and authorisation permissions returned by Google, along with the credentials needed to maintain that connection.</p>
        <p><b>Content and media.</b> Videos, captions, titles, descriptions and other post details you submit are processed to provide the upload and publishing features you choose to use.</p>
        <p><b>Technical and usage information.</b> Our hosting, database and security infrastructure may process request, diagnostic, device and error information needed to operate and protect the service.</p>
        <h2>2. Google API and YouTube data</h2>
        <p>When you connect a Google or YouTube account, Google displays the permissions requested and you choose whether to grant them. PostCircuit uses authorised YouTube data to identify your channel and support the YouTube features you initiate, including preparing and uploading content where available.</p>
        <p>PostCircuit's use and transfer of information received from Google APIs will comply with the Google API Services User Data Policy, including its Limited Use requirements. We do not sell Google user data, use it for advertising, or transfer it to third parties except as needed to provide the feature you requested, comply with law, or protect the service.</p>
        <p>You can revoke PostCircuit's Google access from your Google Account security settings. Revocation may disable connected features. Removing a connection in the app may not automatically revoke Google's permission.</p>
        <h2>3. How we use information</h2>
        <p>We use information to authenticate users, connect supported channels, store and manage media and post details, carry out publishing actions requested by users, provide support, maintain security, troubleshoot errors and improve reliability.</p>
        <h2>4. Service providers</h2>
        <p>PostCircuit uses Supabase for authentication and database services, Cloudflare for application hosting and media infrastructure, and Google APIs when you connect Google or YouTube. These providers process information as necessary to deliver their services and under their applicable terms and privacy commitments.</p>
        <h2>5. Storage and security</h2>
        <p>PostCircuit is designed to use private application storage for uploaded media. Access to stored media and account information is intended to be limited to the service and authorised users. Google OAuth credentials are encrypted before being stored by the application. We use reasonable technical and organisational safeguards, but no online service can guarantee absolute security.</p>
        <h2>6. Retention and deletion</h2>
        <p>We retain account, connection, post and media information for as long as needed to provide the service, maintain security and meet legal obligations. You may request deletion of your account information or content by contacting CREOVIS through its <a href="https://creovis.co/contact">contact page</a>. Some records may be retained where required for security, dispute resolution or legal compliance. You can revoke Google access at any time through your Google Account.</p>
        <h2>7. Your responsibilities and third-party services</h2>
        <p>You are responsible for ensuring that content you upload and publish is lawful and that you have the necessary rights and permissions. Connected platforms are independent services governed by their own terms and privacy policies.</p>
        <h2>8. Children</h2>
        <p>PostCircuit is not designed for children and should not be used by anyone who is not permitted to use the connected services under their applicable age requirements.</p>
        <h2>9. Changes and contact</h2>
        <p>We may update this policy as the product or applicable requirements change. The latest version will be published at this URL. For privacy questions or requests, contact CREOVIS through <a href="https://creovis.co/contact">creovis.co/contact</a>.</p>
      </> : <>
        <p>These Terms of Service govern your access to and use of PostCircuit, a publishing workflow product operated by CREOVIS. By using PostCircuit, you agree to these Terms.</p>
        <h2>1. The service</h2>
        <p>PostCircuit helps users prepare, manage and publish content to supported social platforms. Features may change, be limited, or be unavailable while the product is in early access. We do not guarantee uninterrupted availability or that every attempted post will be accepted by a third-party platform.</p>
        <h2>2. Accounts and connected channels</h2>
        <p>You are responsible for your account and for activity carried out through it. You may connect only social accounts that you own or are authorised to manage. You are responsible for maintaining access to your Google account and reviewing the permissions you grant.</p>
        <h2>3. Your content and rights</h2>
        <p>You retain ownership of content you submit. You grant PostCircuit and its service providers permission to host, process, transmit and adapt that content only as needed to operate the features you request. You confirm that you have all rights, licences, permissions and consents required to upload and publish your content.</p>
        <h2>4. Publishing and platform rules</h2>
        <p>You are responsible for reviewing your video, caption, title, description, audience settings and other publishing details before publishing. You must follow the terms, community guidelines, API rules and applicable policies of YouTube, Instagram, Facebook and any other connected platform. A successful action in PostCircuit does not guarantee distribution, reach, recommendation or continued availability on a platform.</p>
        <h2>5. Shared media storage</h2>
        <p>PostCircuit is designed around a shared application storage pool with a planned 10 GB active-storage limit across users. This is an application-level limit, not a guarantee of Cloudflare plan capacity or billing allowances. Uploads may be paused when the limit is reached. Users should delete media they no longer need to release space. Deletion may be irreversible; do not rely on PostCircuit as your only backup.</p>
        <h2>6. Acceptable use</h2>
        <p>You must not use PostCircuit to violate law or another person's rights, upload malware or unlawful content, attempt unauthorised access, interfere with the service, evade platform limits, or misuse third-party APIs. We may restrict access when reasonably necessary to protect users, the service or third parties.</p>
        <h2>7. Third-party services</h2>
        <p>Google, YouTube, Meta and other connected platforms are independent services. Their availability, API permissions, publishing rules and decisions are outside CREOVIS's control. Your use of those services remains subject to their own terms.</p>
        <h2>8. Intellectual property</h2>
        <p>PostCircuit's software, name, logos and service materials are owned by CREOVIS or its licensors. These Terms grant you a limited, non-exclusive, revocable right to use the service for its intended purpose. They do not transfer ownership of the service or your content.</p>
        <h2>9. Availability, disclaimers and liability</h2>
        <p>PostCircuit is provided on an “as available” basis. To the extent permitted by applicable law, CREOVIS disclaims implied warranties and is not liable for indirect or consequential losses arising from use of the service. Nothing in these Terms limits rights or liability that cannot legally be limited.</p>
        <h2>10. Suspension and termination</h2>
        <p>You may stop using PostCircuit at any time and revoke Google access through your Google Account. We may suspend or terminate access for material breach, unlawful use or security risks. Data handling after termination is described in the <a href="/privacy-policy">Privacy Policy</a>.</p>
        <h2>11. Changes to these Terms</h2>
        <p>We may revise these Terms as PostCircuit develops. The latest version will be posted at this URL with an updated effective date. Continued use after changes take effect constitutes acceptance to the extent permitted by law.</p>
        <h2>12. Contact</h2>
        <p>For questions about these Terms, contact CREOVIS through <a href="https://creovis.co/contact">creovis.co/contact</a>.</p>
      </>}
    </article>
    <footer className="legal-footer"><a href="/">PostCircuit</a><span> A CREOVIS product · © 2026 PostCircuit</span><a href={privacy ? "/terms-of-service" : "/privacy-policy"}>{privacy ? "Terms of Service" : "Privacy Policy"}</a></footer>
  </main>;
}

export default function App() {
  const [page, setPage] = useState('landing');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signInLoading, setSignInLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.innerWidth <= 780);
  const [focusChannel, setFocusChannel] = useState('');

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
      setAuthError('Supabase is not configured yet. Add the two PostCircuit environment variables in Cloudflare Pages.');
      return;
    }
    setSignInLoading(true);
    // If Google YouTube OAuth returned without a usable app session, keep the
    // user on the Channels destination through the app's Google sign-in round-trip.
    const returnParams = new URLSearchParams(window.location.search);
    const returnToAccounts = returnParams.get('page') === 'accounts' || returnParams.has('connection');
    const redirectUrl = new URL('/', 'https://postcircuit.creovis.co');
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
    if (error) setAuthError(error.message);
    else setPage('landing');
  }
  const titleMap = { overview: 'Overview', create: 'Create post', library: 'Media library', history: 'Publishing history', accounts: 'Channels', settings: 'Settings', terms: 'Terms & storage', 'channel-instagram': 'Instagram settings', 'channel-youtube': 'YouTube settings', 'channel-facebook': 'Facebook settings' };
  const subtitles = { overview: 'A clear view of your publishing workspace.', create: 'Prepare one video for all the right places.', library: 'Your private home for video assets.', history: 'Track every platform independently.', accounts: 'Your channels, connected on your terms.', settings: 'Your workspace preferences.', terms: 'Shared storage rules, permissions and deletion.', 'channel-instagram': 'Manage your Instagram connection.', 'channel-youtube': 'Manage your YouTube connection.', 'channel-facebook': 'Manage your Facebook connection.' };
  const validPages = ['overview', 'create', 'library', 'history', 'accounts', 'settings', 'terms', 'channel-instagram', 'channel-youtube', 'channel-facebook'];
  const go = next => {
    if (!validPages.includes(next)) return;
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
  if (authLoading) return <main className="landing"><div className="auth-loading">Loading your PostCircuit session…</div></main>;
  if (!user || page === 'landing') return <Landing onEnter={signIn} busy={signInLoading} configError={authError}/>;
  return <div className="app-shell"><Sidebar page={page} setPage={go} user={user} onSignOut={signOut} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(v => !v)} onClose={() => setSidebarCollapsed(window.innerWidth <= 780)}/><main className="main-area"><Topbar title={titleMap[page]} subtitle={subtitles[page]} onCreate={() => go('create')}/>{page === 'overview' ? <Overview setPage={go} userId={user.id}/> : page === 'create' ? <CreatePost setPage={go} userId={user.id}/> : page === 'accounts' ? <Accounts setPage={go}/> : page.startsWith('channel-') ? <Accounts setPage={go} focusPlatform={focusChannel} user={user}/> : page === 'settings' ? <Settings user={user}/> : page === 'terms' ? <TermsAndStorage/> : page === 'library' ? <MediaLibrary setPage={go}/> : page === 'history' ? <PublishingHistory setPage={go}/> : <EmptyPage type={page} setPage={go}/>}</main></div>;
}
