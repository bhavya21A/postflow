import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleCheck, Clock3, Facebook, Film, Instagram, Menu, Pause, Play, Plus, Sparkles, Upload, X, Youtube } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './apnaflow-landing.css';

const brand = '/apnaflow/';
const motion = brand + 'flow-motion.mp4';
const poster = brand + 'flow-poster.webp';
const heroMotion = brand + 'hero-vermilion.mp4';
const heroPoster = brand + 'hero-vermilion.webp';
const channels = [
  { name: 'Instagram', detail: 'Reels', icon: Instagram },
  { name: 'YouTube', detail: 'Videos & Shorts', icon: Youtube },
  { name: 'Facebook', detail: 'Page Reels', icon: Facebook },
];
const workflow = [
  { name: 'Upload your video', detail: 'Add the finished edit once. Keep the original in your media library for future posts.' },
  { name: 'Choose destinations', detail: 'Pick where the video should go and set the format and publishing options.' },
  { name: 'Prepare content', detail: 'Write your captions or generate a first draft, then edit it in your own voice.' },
  { name: 'Review & publish', detail: 'Review before publishing. Check the result for each channel in your history.' },
];
const audiences = [
  { name: 'Creators', image: 'flow-creator.webp', note: 'Make time for the next idea.', detail: 'Spend less time repeating uploads and more time making the work you love.' },
  { name: 'Agencies', image: 'flow-agency.webp', note: 'Make more of every edit.', detail: 'Prepare a finished video for different channels, without starting over.' },
  { name: 'Social managers', image: 'flow-manager.webp', note: 'Keep publishing in sight.', detail: 'Organise channel-specific captions and keep track of publishing results.' },
  { name: 'Businesses', image: 'flow-business.webp', note: 'Show up where it matters.', detail: 'Get your stories and updates ready for the platforms your audience uses.' },
];
const navigation = [['#workflow-details', 'How it works'], ['#features', 'Features'], ['#channel-destinations', 'Channels']];
const faqs = [
  ['What is ApnaFlow?', 'ApnaFlow is a video publishing workspace. Upload a finished video, prepare it for individual channels, and track publishing results from one place.'],
  ['Can I publish to multiple platforms?', 'Yes. ApnaFlow supports Instagram Reels, YouTube videos and Shorts, and Facebook Page Reels, with the relevant connected accounts and publishing options.'],
  ['Is ApnaFlow a video editor?', 'No. Bring your finished edit into ApnaFlow. It is designed for preparing and publishing videos, not editing them.'],
  ['Who is ApnaFlow for?', 'Creators, agencies, social media managers, businesses and anyone who wants a more straightforward video publishing workflow.'],
];

function Logo({ dark = false }) {
  return <img className="af-logo" width="166" height="47" alt="ApnaFlow" src={brand + (dark ? 'apnaflow-horizontal-vermilion-white.svg' : 'apnaflow-horizontal-vermilion-carbon.svg')} />;
}
function Mark({ className = '' }) {
  return <img className={className} src={brand + 'apnaflow-brandmark-carbon.svg'} alt="" aria-hidden="true" />;
}
function MotionVideo({ className = '', label, preload = 'metadata', videoSrc = motion, posterSrc = poster, showControls = true }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [allowed, setAllowed] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => setAllowed(!media.matches);
    media.addEventListener('change', changed);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .15 });
    if (ref.current) observer.observe(ref.current);
    return () => { media.removeEventListener('change', changed); observer.disconnect(); };
  }, []);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (allowed && visible) video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [allowed, visible]);
  return <div className={'af-motion-player ' + className}>
    <div className="af-motion-window">
      <video ref={ref} src={videoSrc} poster={posterSrc} preload={preload} muted loop playsInline
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label={label} />
    </div>
    {showControls && <button className="af-video-control" type="button" aria-label={playing ? 'Pause ' + label : 'Play ' + label}
      onClick={() => {
        if (playing) { setAllowed(false); ref.current?.pause(); }
        else { setAllowed(true); ref.current?.play().catch(() => setPlaying(false)); }
      }}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>}
  </div>;
}
function CheckChannels({ selected = channels.map(c => c.name), toggle }) {
  return <div className="af-check-channels">
    {channels.map(({ name, detail, icon: Icon }) => {
      const checked = selected.includes(name);
      const contents = <><Icon size={19} aria-hidden="true" /><span><strong>{name}</strong><small>{detail}</small></span><span className={'af-check ' + (checked ? 'is-checked' : '')}>{checked && <Check size={13} />}</span></>;
      return toggle ? <button key={name} type="button" aria-pressed={checked} onClick={() => toggle(name)}>{contents}</button> : <div key={name}>{contents}</div>;
    })}
  </div>;
}
function Hero({ openSignIn, busy }) {
  return <section className="af-wrap af-hero" id="workflow" aria-labelledby="af-hero-title">
    <div className="af-hero-copy">
      <h1 id="af-hero-title">Create more.<br />Manage less.</h1>
      <p>One video. Every destination.<br className="af-desktop-break" /> One publishing workflow.</p>
      <button className="af-button af-primary" type="button" onClick={openSignIn} disabled={busy}>Get started <ArrowUpRight size={20} /></button>
    </div>
    <div className="af-hero-visual">
      <MotionVideo className="af-hero-mask" label="hero video" preload="auto" videoSrc={heroMotion} posterSrc={heroPoster} showControls={false} />
      <div className="af-hero-publisher">
        <div className="af-demo-heading"><span>Choose destinations</span><span className="af-mini-label">Preview</span></div>
        <CheckChannels />
        <button type="button" className="af-demo-publish" onClick={openSignIn} disabled={busy}>Get ready to publish <ArrowUpRight size={16} /></button>
      </div>
    </div>
  </section>;
}
function LogoLoop() {
  const [paused, setPaused] = useState(false);
  return <div className="af-platform-strip" id="channels">
    <div className="af-logo-caption">Publish to</div>
    <div className="af-marquee" data-paused={paused}>
      <div className="af-marquee-track">
        {[0, 1, 2, 3].map((copy) => <div key={copy} className="af-marquee-set" aria-hidden={copy !== 0}>
          {channels.map(({ name, icon: Icon }) => <span key={name}><Icon size={36} strokeWidth={2.2} aria-hidden="true" />{name}</span>)}
        </div>)}
      </div>
    </div>
    <button type="button" className="af-marquee-control" onClick={() => setPaused(v => !v)} aria-label={paused ? 'Play logo loop' : 'Pause logo loop'}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
  </div>;
}
function CarouselControls({ items, index, setIndex, name }) {
  const move = (offset) => setIndex((index + offset + items.length) % items.length);
  return <div className="af-carousel-controls">
    <button type="button" className="af-round-button" aria-label={'Previous ' + name} onClick={() => move(-1)}><ArrowLeft size={20} /></button>
    <div className="af-dots" aria-label={name + ' slides'}>{items.map((item, i) => <button key={item.name} type="button" className={index === i ? 'active' : ''} aria-label={'Show ' + item.name} aria-current={index === i ? 'true' : undefined} onClick={() => setIndex(i)} />)}</div>
    <button type="button" className="af-round-button" aria-label={'Next ' + name} onClick={() => move(1)}><ArrowRight size={20} /></button>
  </div>;
}
function useCarouselGestures(index, setIndex, length) {
  const start = useRef(null);
  return {
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      setIndex((index + (event.key === 'ArrowRight' ? 1 : -1) + length) % length);
    },
    onTouchStart: (event) => { start.current = event.touches[0].clientX; },
    onTouchEnd: (event) => {
      if (start.current === null) return;
      const delta = event.changedTouches[0].clientX - start.current;
      start.current = null;
      if (Math.abs(delta) > 45) setIndex((index + (delta < 0 ? 1 : -1) + length) % length);
    },
  };
}
function Destinations() {
  const [index, setIndex] = useState(1);
  const [short, setShort] = useState(false);
  const gestures = useCarouselGestures(index, setIndex, channels.length);
  const selected = channels[index];
  const wide = selected.name === 'YouTube' && !short;
  const peek = (offset) => {
    const i = (index + offset + channels.length) % channels.length;
    const c = channels[i];
    return <button className="af-media-peek" type="button" onClick={() => setIndex(i)} aria-label={'Show ' + c.name} key={c.name}>
      <img src={poster} alt="" loading="lazy" /><span><c.icon size={19} />{c.name}</span><span className="af-peek-arrow"><ArrowUpRight size={17} /></span>
    </button>;
  };
  return <section className="af-section af-destinations" id="channel-destinations" aria-labelledby="af-destinations-title">
    <div className="af-wrap">
      <div className="af-section-heading af-reveal"><h2 id="af-destinations-title">One video.<br />Every destination.</h2><p>Keep the original video. Prepare the format and publishing details for every channel.</p></div>
      <div className="af-media-carousel" role="region" aria-roledescription="carousel" aria-label="Destination video previews" tabIndex={0} {...gestures}>
        {peek(-1)}
        <div className="af-media-main">
          <div className={'af-media-stage ' + (wide ? 'is-wide' : 'is-portrait')}><MotionVideo label={selected.name + ' example video'} className="af-channel-player" /></div>
          <div className="af-media-meta" aria-live="polite"><span><selected.icon size={22} /><strong>{selected.name}</strong><small>{wide ? '16:9 video' : '9:16 vertical'}</small></span>
            {selected.name === 'YouTube' && <div className="af-format-toggle" role="group" aria-label="YouTube format preview"><button type="button" aria-pressed={!short} onClick={() => setShort(false)}>Video</button><button type="button" aria-pressed={short} onClick={() => setShort(true)}>Short</button></div>}
          </div>
        </div>
        {peek(1)}
      </div>
      <CarouselControls items={channels} index={index} setIndex={setIndex} name="destination" />
    </div>
  </section>;
}
function Workflow() {
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState(channels.map(c => c.name));
  const toggle = name => setSelected(prev => prev.includes(name) ? prev.filter(c => c !== name) : [...prev, name]);
  return <section className="af-workflow af-section" id="workflow-details" aria-labelledby="af-workflow-title">
    <div className="af-wrap">
      <div className="af-workflow-intro af-reveal"><h2 id="af-workflow-title">From edit<br />to everywhere.</h2><div><strong>Four steps.<br />One publishing workflow.</strong><p>Bring your finished video. Leave the repetitive work behind.</p></div></div>
      <div className="af-workflow-grid"><ol className="af-steps" aria-label="Publishing steps">
        {workflow.map(({ name, detail }, index) => <li key={name} className={index === active ? 'active' : ''}><button type="button" aria-pressed={index === active} aria-controls="af-workflow-preview" onClick={() => setActive(index)}><small>{String(index+1).padStart(2,'0')}</small><span>{name}</span><ArrowUpRight size={21} /></button>{index === active && <p>{detail}</p>}</li>)}
      </ol>
      <div className="af-workflow-preview" id="af-workflow-preview">
        <div className="af-workflow-card" key={active}>
          <div className="af-demo-heading"><span>{workflow[active].name}</span><span className="af-mini-label">Interactive preview</span></div>
          {active === 0 && <><div className="af-upload-example"><img src={poster} alt="Example finished video" /><div><Film size={22} /><strong>spring-edit.mp4</strong><small>Finished video · Example</small></div></div><div className="af-status"><CircleCheck size={18} /> Source video ready</div></>}
          {active === 1 && <CheckChannels selected={selected} toggle={toggle} />}
          {active === 2 && <div className="af-caption-example"><span><Sparkles size={19} /> AI caption draft</span><p>New season, new perspective. A little movement makes all the difference.</p><small>Example draft · Edit in your own voice</small></div>}
          {active === 3 && <><div className="af-review-list">{channels.filter(c => selected.includes(c.name)).map(c => <div key={c.name}><c.icon size={19} />{c.name}<span><Check size={16} /> Ready</span></div>)}{!selected.length && <p>Choose a destination in step two.</p>}</div><div className="af-status"><Clock3 size={18} /> Review before publishing</div></>}
          <div className="af-demo-bottom"><span>Step {active+1} of 4</span>{active < 3 && <button type="button" onClick={() => setActive(i => i + 1)}>Next <ArrowRight size={16} /></button>}</div>
        </div>
      </div></div>
    </div>
  </section>;
}
function Features() {
  return <section className="af-section af-features" id="features" aria-labelledby="af-features-title"><div className="af-wrap">
    <div className="af-section-heading af-reveal"><h2 id="af-features-title">Publish without<br />the repetition.</h2><p>Practical tools for the work that comes after the edit.</p></div>
    <article className="af-feature-row af-feature-library"><div className="af-feature-copy"><Film size={27} /><h3>Keep your<br />videos ready.</h3><p>A shared media library keeps your original videos ready for the next post.</p></div><div className="af-feature-art"><div className="af-library-ui"><div className="af-demo-heading">Media library <span className="af-mini-label">Example</span></div><div className="af-library-tiles">{['spring-edit.mp4', 'studio-edit.mp4', 'daily-clip.mp4'].map((name, i) => <div key={name}><img src={i === 0 ? poster : brand + (i === 1 ? 'flow-creator.webp' : 'flow-business.webp')} loading="lazy" alt="" /><strong>{name}</strong><small>Video</small></div>)}</div></div></div></article>
    <article className="af-feature-row af-feature-settings"><div className="af-feature-copy"><Sparkles size={27} /><h3>Make every destination<br />your own.</h3><p>Choose channel settings, write your caption or generate an AI draft to make it yours.</p></div><div className="af-feature-art"><div className="af-caption-ui"><div className="af-demo-heading"><Instagram size={20} /> Instagram Reel <span className="af-mini-label">Example</span></div><div className="af-caption-example"><span><Sparkles size={17} /> Caption draft</span><p>Little moments. Big energy.<br />Make this season yours.</p><small>Caption preview</small></div><div className="af-format-summary"><span>Video format</span><strong>9:16 · Reel</strong></div></div></div></article>
    <article className="af-feature-row af-feature-history"><div className="af-feature-copy"><Clock3 size={27} /><h3>Know what<br />went live.</h3><p>See which destinations published successfully and which need another look.</p></div><div className="af-feature-art"><div className="af-history-ui"><div className="af-demo-heading">Publishing history <span className="af-mini-label">Example</span></div><div className="af-review-list">{channels.map((c, i) => <div key={c.name}><c.icon size={21} />{c.name}<span className={i === 2 ? 'af-pending' : ''}>{i === 2 ? <Clock3 size={16} /> : <CircleCheck size={16} />}{i === 2 ? 'Needs review' : 'Published'}</span></div>)}</div></div></div></article>
  </div></section>;
}
function Audience() {
  const [index, setIndex] = useState(0);
  const gestures = useCarouselGestures(index, setIndex, audiences.length);
  const selected = audiences[index];
  const peek = (offset) => {
    const i = (index + offset + audiences.length) % audiences.length;
    return <button type="button" className="af-audience-peek" onClick={() => setIndex(i)} aria-label={'Show ' + audiences[i].name}><img src={brand + audiences[i].image} alt="" loading="lazy" /><span>{audiences[i].name}</span></button>;
  };
  return <section className="af-section af-audience" aria-labelledby="af-audience-title"><div className="af-wrap"><div className="af-section-heading af-reveal"><h2 id="af-audience-title">Built around<br />your work.</h2><p>Different kinds of work. One simpler publishing workflow.</p></div>
    <div className="af-audience-tabs" role="group" aria-label="Who uses ApnaFlow">{audiences.map((a,i) => <button type="button" key={a.name} aria-pressed={i === index} onClick={() => setIndex(i)}>{a.name}</button>)}</div>
    <div className="af-audience-carousel" role="region" aria-roledescription="carousel" aria-label="Audience examples" tabIndex={0} {...gestures}>{peek(-1)}<div className="af-audience-main"><img key={selected.image} src={brand+selected.image} alt={'Workspace example for ' + selected.name.toLowerCase()} loading="lazy" /><div className="af-audience-caption" aria-live="polite"><h3>{selected.note}</h3><p>{selected.detail}</p></div></div>{peek(1)}</div>
    <CarouselControls items={audiences} index={index} setIndex={setIndex} name="audience" />
  </div></section>;
}
function FAQ() {
  return <section className="af-section af-faq" aria-labelledby="af-faq-title"><div className="af-wrap af-faq-grid"><div className="af-faq-copy af-reveal"><h2 id="af-faq-title">Good to<br />know.</h2><div className="af-faq-mark" aria-hidden="true" /></div><div className="af-faq-list">{faqs.map(([q,a]) => <details key={q}><summary>{q}<Plus size={22} /></summary><p>{a}</p></details>)}</div></div></section>;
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
  const root = useRef(null);
  const openSignIn = () => dialogRef.current.showModal();
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray('.af-reveal', root.current).forEach(el => {
        gsap.from(el, { y: 28, opacity: .65, duration: .8, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
    });
    return () => mm.revert();
  }, []);
  return <div ref={root} className="af-landing" id="top">
    <a className="af-skip" href="#af-main">Skip to content</a>
    <header className="af-header"><div className="af-wrap af-header-inner">
      <a href="/" aria-label="ApnaFlow home"><Logo /></a>
      <nav id="af-navigation" className="af-nav" aria-label="Main navigation" data-open={menuOpen}>{navigation.map(([href,label]) => <a href={href} key={href} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>
      <div className="af-header-actions"><button className="af-sign-in" type="button" onClick={openSignIn} disabled={busy}>{busy ? 'Connecting…' : 'Sign in'} <ArrowUpRight size={17} /></button><button className="af-menu" type="button" aria-expanded={menuOpen} aria-controls="af-navigation" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={23} /> : <Menu size={23} />}</button></div>
    </div></header>
    <main id="af-main">
      <Hero openSignIn={openSignIn} busy={busy} />
      <LogoLoop />
      <Destinations />
      <Workflow />
      <Features />
      <Audience />
      <FAQ />
      <section className="af-close" id="publishing"><div className="af-wrap af-close-inner"><div><h2>Find your<br />flow.</h2><p>One finished edit. More possibilities.</p><button className="af-button af-dark-button" type="button" onClick={openSignIn} disabled={busy}>Get started <ArrowUpRight size={20} /></button></div><Mark className="af-close-mark" /></div></section>
    </main>
    <footer className="af-footer"><div className="af-wrap"><div className="af-footer-main"><div><a href="/" aria-label="ApnaFlow home"><Logo dark /></a><p>A Creovis product</p></div><nav aria-label="Footer navigation">{navigation.map(([href,label]) => <a href={href} key={href}>{label}</a>)}</nav><a className="af-text-link" href="#top">Back to top <ArrowUpRight size={17} /></a></div><div className="af-footer-bottom"><span>© {new Date().getFullYear()} ApnaFlow</span><a href="/privacy-policy">Privacy policy</a><a href="/terms-of-service">Terms of service</a><details className="af-credits"><summary>Media credits</summary><p>Video: <a href="https://www.pexels.com/video/a-woman-putting-her-hands-in-the-camera-8020152/">SHVETS production</a> (hero, color-graded) and <a href="https://www.pexels.com/video/stylish-woman-walking-down-urban-street-in-spring-30298600/">Sasha Poberailo</a> (destination preview). Photography: <a href="https://www.pexels.com/photo/indian-female-freelancer-using-laptop-at-table-in-workspace-6392968/">William Fortunato</a>, <a href="https://www.pexels.com/photo/office-team-looking-at-the-laptop-5466236/">Antoni Shkraba</a>, <a href="https://www.pexels.com/photo/a-person-using-her-laptop-at-the-office-8837769/">office photograph</a>, and <a href="https://www.pexels.com/photo/focused-woman-in-apron-using-laptop-4353586/">Ketut Subiyanto</a> on Pexels.</p></details></div></div></footer>
    <SignIn dialogRef={dialogRef} onEnter={onEnter} busy={busy} configError={configError} />
  </div>;
}
