import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight, Check, Facebook, Instagram, Youtube, UploadCloud, FileVideo2, Sparkles } from 'lucide-react';

const SOURCE_POSTER = 'https://images.pexels.com/videos/7114939/black-black-model-black-people-chinatown-7114939.jpeg?auto=compress&cs=tinysrgb&w=1200';
const SOURCE_VIDEO = 'https://www.pexels.com/download/video/7114939/';

const destinations = [
  { id: 'instagram', name: 'Instagram', format: 'REEL · 9:16', Icon: Instagram, status: 'READY TO PUBLISH' },
  { id: 'youtube', name: 'YouTube', format: 'SHORT · 9:16', Icon: Youtube, status: 'READY TO PUBLISH' },
  { id: 'facebook', name: 'Facebook', format: 'PAGE REEL · 9:16', Icon: Facebook, status: 'READY TO PUBLISH' },
];

export default function ScrollReleaseHero({ onEnter, busy }) {
  const sectionRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    let context;
    let cancelled = false;
    let ScrollTrigger;
    let gsap;

    const setup = async () => {
      const runtime = await import('gsap');
      const plugin = await import('gsap/ScrollTrigger');
      if (cancelled) return;
      gsap = runtime.gsap;
      ScrollTrigger = plugin.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      context = gsap.context(() => {
        const source = section.querySelector('.srh-source');
        const routes = section.querySelector('.srh-routes');
        const outputs = gsap.utils.toArray('.srh-output', section);
        const intro = section.querySelector('.srh-intro');
        const phase = section.querySelector('.srh-phase');
        const progress = section.querySelector('.srh-progress-fill');

        if (reduceMotion || window.matchMedia('(max-width: 760px)').matches) {
          gsap.set([source, routes, ...outputs], { clearProps: 'all' });
          gsap.set(outputs, { autoAlpha: 1 });
          return;
        }

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=220%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        timeline
          .to(intro, { y: -42, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0.05)
          .fromTo(source, { x: 0, y: 20, scale: 1 }, { x: -250, y: 12, scale: 0.82, duration: 0.9, ease: 'power2.inOut' }, 0.48)
          .fromTo(routes, { autoAlpha: 0, scaleX: 0.1 }, { autoAlpha: 1, scaleX: 1, duration: 0.65, transformOrigin: 'left center', ease: 'power2.out' }, 0.92)
          .fromTo(outputs, { x: 100, y: 28, rotate: 5, autoAlpha: 0, scale: 0.82 }, { x: 0, y: 0, rotate: 0, autoAlpha: 1, scale: 1, stagger: 0.16, duration: 0.75, ease: 'back.out(1.25)' }, 1.12)
          .to(phase, { autoAlpha: 1, y: 0, duration: 0.4 }, 1.75)
          .to(progress, { scaleX: 1, duration: 2.15, ease: 'none' }, 0);
      }, section);
    };

    setup().catch((error) => console.warn('PostCircuit scroll hero fallback:', error));
    return () => {
      cancelled = true;
      context?.revert();
    };
  }, []);

  return (
    <section className="srh-section" id="top" ref={sectionRef}>
      <div className="srh-noise" aria-hidden="true" />
      <div className="srh-topline"><span>POSTCIRCUIT / RELEASE SYSTEM</span><span>ONE SOURCE. EVERY DESTINATION.</span></div>
      <div className="srh-intro">
        <span className="srh-eyebrow"><i /> THE LAST STEP AFTER THE EDIT</span>
        <h1>One upload.<br /><em>Everywhere.</em></h1>
        <p>One finished video becomes a release for every connected channel — without rebuilding the post or uploading the file again.</p>
        <a className="srh-scroll" href="#method"><span>SCROLL TO SEE THE RELEASE</span><ArrowDown size={15} /></a>
      </div>

      <div className="srh-stage" aria-label="Illustration of one video being distributed to three social platforms">
        <div className="srh-source">
          <div className="srh-source-window">
            <video src={SOURCE_VIDEO} poster={SOURCE_POSTER} autoPlay muted loop playsInline preload="metadata" />
            <span className="srh-video-tag"><FileVideo2 size={11} /> MASTER FILE / 01</span>
            <span className="srh-video-time">00:24</span>
          </div>
          <div className="srh-source-meta">
            <div><b>final_cut_v08.mp4</b><small>MP4 · 1080 × 1920 · 24 SEC</small></div>
            <span className="srh-upload-check"><Check size={14} /></span>
          </div>
          <div className="srh-upload-line"><span /></div>
          <div className="srh-upload-caption"><UploadCloud size={12} /> SOURCE RECEIVED</div>
        </div>

        <svg className="srh-routes" viewBox="0 0 500 330" fill="none" aria-hidden="true">
          <path className="srh-route srh-route-main" d="M0 165 H115" />
          <path className="srh-route" d="M115 165 C170 165 160 55 245 55 H485" />
          <path className="srh-route" d="M115 165 H485" />
          <path className="srh-route" d="M115 165 C170 165 160 275 245 275 H485" />
          <circle cx="115" cy="165" r="4" />
          <circle cx="245" cy="55" r="3" /><circle cx="245" cy="165" r="3" /><circle cx="245" cy="275" r="3" />
        </svg>

        <div className="srh-output-stack">
          {destinations.map(({ id, name, format, Icon, status }, index) => (
            <article className={`srh-output srh-output--${id}`} key={id}>
              <div className="srh-output-preview">
                <img src={SOURCE_POSTER} alt="" />
                <span className="srh-output-index">0{index + 1}</span>
              </div>
              <div className="srh-output-info">
                <div className="srh-platform-name"><Icon size={15} /><b>{name}</b></div>
                <small>{format}</small>
                <span className="srh-ready"><i /> {status}</span>
              </div>
              <ArrowUpRight size={15} className="srh-output-arrow" />
            </article>
          ))}
        </div>
      </div>

      <div className="srh-phase"><span><Sparkles size={13} /> ONE UPLOAD. THREE DESTINATIONS.</span><b>MAKE ONCE. MOVE EVERYWHERE.</b><button onClick={onEnter} disabled={busy}>{busy ? 'CONNECTING…' : 'START PUBLISHING'} <ArrowUpRight size={15} /></button></div>
      <div className="srh-footer"><span>01 / INGEST <i>—</i> 02 / ROUTE <i>—</i> 03 / RELEASE</span><span>SCROLL TO UNFOLD <b>↓</b></span></div>
      <div className="srh-progress"><span className="srh-progress-fill" /></div>
    </section>
  );
}
