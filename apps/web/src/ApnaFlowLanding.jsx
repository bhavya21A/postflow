import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Check, Clock3, Facebook, Film,
  Instagram, Menu, Play, SlidersHorizontal, Sparkles, Upload, X, Youtube,
} from 'lucide-react';
import './apnaflow-landing.css';

const brand = '/apnaflow/';
const channels = [
  { name: 'Instagram', detail: 'Reels', icon: Instagram },
  { name: 'YouTube', detail: 'Videos & Shorts', icon: Youtube },
  { name: 'Facebook', detail: 'Page Reels', icon: Facebook },
];
const workflow = [
  { name: 'Upload your video', detail: 'Add the finished edit once. Keep the original in your media library for future posts.', icon: Upload, status: 'Source video ready' },
  { name: 'Choose your channels', detail: 'Pick where the video should go. Set the format and publishing options for each destination.', icon: SlidersHorizontal, status: 'Destinations selected' },
  { name: 'Write your captions', detail: 'Write your own captions or generate a draft for each channel, then edit it in your voice.', icon: Sparkles, status: 'Captions ready to review' },
  { name: 'Review and publish', detail: 'Review the post before sending it. Check the result for each channel in your publishing history.', icon: Check, status: 'Ready for final review' },
];
const navigation = [
  ['#workflow-details', 'How it works'],
  ['#features', 'Features'],
  ['#channel-destinations', 'Channels'],
];

function Logo({ dark = false }) {
  return <img className="af-logo" width="166" height="47" alt="ApnaFlow" src={brand + (dark ? 'apnaflow-horizontal-vermilion-white.svg' : 'apnaflow-horizontal-vermilion-carbon.svg')} />;
}

function FluidMark() {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => setPlaying(false), 3500);
    return () => window.clearTimeout(timeout);
  }, [playing]);

  return <div className="af-brand-panel">
    <div className="af-panel-top"><span>ApnaFlow by Creovis</span><ArrowUpRight size={21} aria-hidden="true" /></div>
    <img
      className="af-fluid-mark"
      src={brand + (playing ? 'apnaflow-fluid-morph-carbon.svg' : 'apnaflow-brandmark-carbon.svg')}
      width="264" height="264" alt=""
    />
    <div className="af-panel-bottom">
      <span>Fluid F</span>
      <button type="button" aria-label="Play logo animation" onClick={() => setPlaying(true)} disabled={playing}>
        <Play size={15} fill="currentColor" aria-hidden="true" />
      </button>
    </div>
  </div>;
}

function Workflow() {
  const [active, setActive] = useState(0);
  const stage = workflow[active];

  return <section className="af-workflow" id="workflow-details" aria-labelledby="af-workflow-title">
    <div className="af-wrap af-section">
      <div className="af-section-heading">
        <h2 id="af-workflow-title">From edit<br />to everywhere.</h2>
        <p>Upload one source video, prepare it for each channel and track what gets published.</p>
      </div>
      <div className="af-workflow-grid">
        <ol className="af-steps" aria-label="Publishing steps">
          {workflow.map(({ name, detail }, index) => <li key={name}>
            <button type="button" aria-pressed={index === active} aria-controls="af-workflow-preview" onClick={() => setActive(index)}>
              <span className="af-step-number">{String(index + 1).padStart(2, '0')}</span>
              <span>{name}</span>
              <ArrowUpRight size={19} aria-hidden="true" />
            </button>
            {index === active && <p>{detail}</p>}
          </li>)}
        </ol>
        <figure className="af-workflow-photo" id="af-workflow-preview">
          <img src="/pc-editor.webp" width="1120" height="1400" alt="Video editor working at a desktop monitor" loading="lazy" />
          <figcaption aria-live="polite"><stage.icon size={20} aria-hidden="true" /><span>{stage.status}</span><small>Example workflow</small></figcaption>
        </figure>
      </div>
    </div>
  </section>;
}

function Destinations() {
  const [short, setShort] = useState(false);

  return <section className="af-destinations" id="channel-destinations" aria-labelledby="af-destinations-title">
    <div className="af-wrap af-section">
      <div className="af-section-heading">
        <h2 id="af-destinations-title">One source.<br />Three destinations.</h2>
        <p>Keep the original video and prepare the format each destination needs.</p>
      </div>
      <div className="af-channel-grid">
        {channels.map(({ name, detail, icon: Icon }) => {
          const youtube = name === 'YouTube';
          return <article key={name} className="af-channel-card">
            <header><Icon size={23} aria-hidden="true" /><div><h3>{name}</h3><p>{detail}</p></div></header>
            <div className="af-format">
              <div className={youtube && !short ? 'af-format-frame af-format-wide' : 'af-format-frame'}>
                <img src="/pc-coast.webp" alt="" loading="lazy" />
                <span>{youtube && !short ? '16:9' : '9:16'}</span>
              </div>
            </div>
            {youtube && <div className="af-format-toggle" role="group" aria-label="YouTube format preview">
              <button type="button" aria-pressed={!short} onClick={() => setShort(false)}>Video</button>
              <button type="button" aria-pressed={short} onClick={() => setShort(true)}>Short</button>
            </div>}
          </article>;
        })}
      </div>
    </div>
  </section>;
}

function SignIn({ dialogRef, onEnter, busy, configError }) {
  return <dialog ref={dialogRef} className="af-dialog" aria-labelledby="af-sign-in-title"
    onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <div className="af-dialog-content">
      <form method="dialog"><button className="af-dialog-close" aria-label="Close sign in"><X size={21} /></button></form>
      <Logo />
      <h2 id="af-sign-in-title">Welcome back.</h2>
      <p>Sign in to continue to your workspace.</p>
      <button className="af-button" type="button" onClick={onEnter} disabled={busy}>
        {busy ? 'Connecting…' : 'Continue with Google'} <ArrowRight size={17} aria-hidden="true" />
      </button>
      {configError && <p className="af-auth-error" role="alert">{configError}</p>}
      <small>Only authorised workspace members can sign in.</small>
    </div>
  </dialog>;
}

export default function ApnaFlowLanding({ onEnter, busy, configError }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useRef(null);
  const openSignIn = () => dialogRef.current.showModal();
  const signInLabel = busy ? 'Connecting…' : 'Sign in';

  return <div className="af-landing" id="top">
    <a className="af-skip" href="#af-main">Skip to content</a>
    <header className="af-header">
      <div className="af-wrap af-header-inner">
        <a href="/" aria-label="ApnaFlow home"><Logo /></a>
        <nav id="af-navigation" className="af-nav" aria-label="Main navigation" data-open={menuOpen}>
          {navigation.map(([href, label]) => <a href={href} key={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
        </nav>
        <div className="af-header-actions">
          <button className="af-sign-in" type="button" onClick={openSignIn} disabled={busy}>{signInLabel} <ArrowUpRight size={17} aria-hidden="true" /></button>
          <button className="af-menu" type="button" aria-expanded={menuOpen} aria-controls="af-navigation"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
    </header>

    <main id="af-main">
      <section className="af-wrap af-hero" id="workflow" aria-labelledby="af-hero-title">
        <div className="af-hero-content">
          <div className="af-hero-label"><span aria-hidden="true" /> Video publishing workspace</div>
          <h1 id="af-hero-title">One video.<br />Everywhere.</h1>
          <p>Upload once, tailor your captions and publish to Instagram, YouTube and Facebook from one workspace.</p>
          <div className="af-hero-actions">
            <button className="af-button af-button-primary" type="button" onClick={openSignIn} disabled={busy}>
              {busy ? 'Connecting…' : 'Open workspace'} <ArrowRight size={19} aria-hidden="true" />
            </button>
            <a className="af-text-link" href="#workflow-details">See how it works <ArrowDownRight size={19} aria-hidden="true" /></a>
          </div>
        </div>
        <FluidMark />
      </section>

      <div className="af-platform-strip" id="channels">
        <div className="af-wrap af-platform-inner">
          <span>Publish directly to</span>
          {channels.map(({ name, icon: Icon }) => <span key={name}><Icon size={21} aria-hidden="true" /> {name}</span>)}
        </div>
      </div>

      <Workflow />

      <section className="af-wrap af-section af-features" id="features" aria-labelledby="af-features-title">
        <div className="af-section-heading"><h2 id="af-features-title">Less repeat work.</h2></div>
        <div className="af-features-grid">
          <article><Film size={25} aria-hidden="true" /><h3>Shared media library</h3><p>Keep the original video ready for your next post.</p></article>
          <article><SlidersHorizontal size={25} aria-hidden="true" /><h3>Channel settings</h3><p>Set the format and publishing options for each destination.</p></article>
          <article><Sparkles size={25} aria-hidden="true" /><h3>AI caption drafts</h3><p>Generate a first draft and edit it in your own voice.</p></article>
          <article><Clock3 size={25} aria-hidden="true" /><h3>Publishing history</h3><p>See which channels published and which need another look.</p></article>
        </div>
      </section>

      <Destinations />

      <section className="af-close" id="publishing">
        <div className="af-wrap af-close-inner">
          <div><h2>Ready to publish?</h2><p>Bring your next finished edit into ApnaFlow.</p></div>
          <button className="af-button" type="button" onClick={openSignIn} disabled={busy}>
            {busy ? 'Connecting…' : 'Open workspace'} <ArrowRight size={19} aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>

    <footer className="af-footer">
      <div className="af-wrap">
        <div className="af-footer-main">
          <div><a href="/" aria-label="ApnaFlow home"><Logo dark /></a><p>A Creovis product</p></div>
          <nav aria-label="Footer navigation">{navigation.map(([href, label]) => <a href={href} key={href}>{label}</a>)}</nav>
          <a className="af-text-link" href="#top">Back to top <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
        <div className="af-footer-bottom">
          <span>© {new Date().getFullYear()} ApnaFlow</span>
          <a href="/privacy-policy">Privacy policy</a>
          <a href="/terms-of-service">Terms of service</a>
          <span className="af-credits">Photography by <a href="https://unsplash.com/photos/person-editing-video-in-dark-workspace-ZdOsQiwp0Ss">Nubelson Fernandes</a> and <a href="https://unsplash.com/photos/aerial-view-of-road-near-body-of-water-during-daytime-6er7GR_nseQ">Riley</a> on Unsplash</span>
        </div>
      </div>
    </footer>
    <SignIn dialogRef={dialogRef} onEnter={onEnter} busy={busy} configError={configError} />
  </div>;
}
