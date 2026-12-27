import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight, Instagram, Youtube, Facebook } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const sampleClip = 'https://videos.pexels.com/video-files/7610982/7610982-hd_1080_1920_30fps.mp4';

export function RibbonMark({ className = '' }) {
  return <img className={('pc-ribbon-mark ' + className).trim()} src="/pc-ribbon.svg" alt="" aria-hidden="true" loading="lazy" decoding="async"/>;
}

function CinematicClip() {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) { video.play().catch(() => {}); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }, { rootMargin: '180px 0px', threshold: .08 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);
  return <div className={'pc-film-frame' + (failed ? ' is-fallback' : '')}>
    <img className="pc-film-poster" src="/pc-editor.webp" alt="" loading="lazy" decoding="async"/>
    {!failed && <video ref={ref} className="pc-film-video" src={sampleClip} poster="/pc-editor.webp" muted loop playsInline preload="none" aria-label="Sample footage of a creator working with video content" onError={() => setFailed(true)}/>}
    <span className="pc-film-index">A SHORT LOOK INTO THE CREATIVE PROCESS</span>
    <span className="pc-film-duration">SAMPLE FOOTAGE · 00:08</span><div className="pc-film-side-still"><img src="/pc-coast.webp" alt="" loading="lazy" decoding="async"/><span>FIELD NOTE / 02</span></div>
  </div>;
}

export function EditorialFilmSection() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const frame = root.current?.querySelector('.pc-film-frame');
        const poster = root.current?.querySelector('.pc-film-poster');
        if (!frame || !poster) return;
        gsap.fromTo(frame, { clipPath: 'inset(12% 10% 12% 10% round 2px)', y: 46 }, {
          clipPath: 'inset(0% 0% 0% 0% round 2px)', y: 0, ease: 'none',
          scrollTrigger: { trigger: frame, start: 'top 88%', end: 'top 32%', scrub: .7 }
        });
        gsap.fromTo(poster, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: .7 } });
        gsap.fromTo(root.current.querySelectorAll('.pc-film-copy > *'), { y: 34, opacity: 0 }, {
          y: 0, opacity: 1, stagger: .1, duration: .8, ease: 'power3.out',
          scrollTrigger: { trigger: root.current, start: 'top 78%', once: true }
        });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);
  return <section className="pc-editorial-film pc-story-section" data-transition-from="#F05235" data-transition-to="#F3EDE3" ref={root} aria-labelledby="pc-film-heading">
    <div className="pc-film-copy">\n      <RibbonMark className="pc-film-ribbon"/>
      <span className="pc-story-kicker">ONE VIDEO. A CLEARER WAY TO PUBLISH.</span>
      <h2 id="pc-film-heading">Your video is ready.<br/><em>Let it travel.</em></h2>
      <p>Start with the video you have already made. Prepare it for Instagram, YouTube and Facebook in one place, then follow each destination through publishing.</p>
      <a href="#workflow-details" className="pc-story-text-link">See how publishing works <ArrowUpRight size={17}/></a>
    </div>
    <CinematicClip/>
    <div className="pc-film-caption"><span>ONE VIDEO. THREE DESTINATIONS.</span><span>FOOTAGE: <a href="https://www.pexels.com/video/editing-pictures-7610982/" target="_blank" rel="noreferrer">LEELOO THE FIRST / PEXELS</a></span></div>\n    <div className="pc-film-audience"><span>MADE FOR</span><strong>Creators</strong><i/> <strong>Social teams</strong><i/> <strong>Growing businesses</strong></div>
  </section>;
}

export function PublishingContrast() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const lines = root.current?.querySelectorAll('.pc-contrast-step');
        if (!lines?.length) return;
        gsap.fromTo(lines, { x: (i) => i % 2 ? 28 : -28, opacity: .28 }, {
          x: 0, opacity: 1, stagger: .16, duration: .8, ease: 'power3.out',
          scrollTrigger: { trigger: root.current, start: 'top 72%', once: true }
        });
        const bridge = root.current?.querySelector('.pc-contrast-bridge');
        gsap.fromTo(bridge, { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: bridge, start: 'top 82%', once: true } });
        const result = root.current?.querySelector('.pc-contrast-result');
        gsap.fromTo(result, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'power4.inOut', scrollTrigger: { trigger: result, start: 'top 80%', once: true } });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);
  return <section className="pc-publishing-contrast pc-story-section" data-transition-from="#F3EDE3" data-transition-to="#171815" ref={root} aria-labelledby="pc-contrast-heading">
    <div className="pc-contrast-heading">
      <span className="pc-story-kicker">A DIFFERENT WAY TO PUBLISH</span>
      <h2 id="pc-contrast-heading">Less repetition.<br/><em>More room to create.</em></h2>
      <p>One shared source. Platform-specific preparation. A clear view of what happens next.</p>
    </div>
    <div className="pc-contrast-flow">
      <div className="pc-contrast-before">
        <span className="pc-contrast-label">WITHOUT A SHARED WORKFLOW</span>
        <div className="pc-contrast-step"><b>01</b><span>Prepare an upload</span><X size={18}/></div>
        <div className="pc-contrast-step"><b>02</b><span>Repeat for another channel</span><X size={18}/></div>
        <div className="pc-contrast-step"><b>03</b><span>Keep track of each result</span><X size={18}/></div>
      </div>
      <div className="pc-contrast-bridge"><span>BRING IT TOGETHER</span></div>
      <div className="pc-contrast-result">
        <span className="pc-contrast-label">WITH POSTCIRCUIT</span>
        <div className="pc-contrast-source"><span className="pc-contrast-source-mark">01</span><div><strong>One video source</strong><small>Start with the edit you already have.</small></div></div>
        <div className="pc-contrast-destinations">
          <span><Instagram size={18}/> Instagram</span><span><Youtube size={19}/> YouTube</span><span><Facebook size={18}/> Facebook</span>
        </div>
        <p>Prepare each destination, review the details, and follow its individual publishing result.</p>
      </div>
    </div>
  </section>;
}

export function AudienceManifesto() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const rows = root.current?.querySelectorAll('.pc-audience-row');
        rows?.forEach((row) => {
          const image = row.querySelector('img');
          gsap.fromTo(row, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .85, ease: 'power3.inOut', scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
          if (image) gsap.fromTo(image, { scale: 1.12 }, { scale: 1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
        });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);
  return <section className="pc-audience-section pc-story-section" data-transition-from="#171815" data-transition-to="#E5B18D" ref={root} aria-labelledby="pc-audience-heading">
    <div className="pc-audience-intro"><span className="pc-story-kicker">BUILT AROUND YOUR PUBLISHING DAY</span><h2 id="pc-audience-heading">Made for people<br/>who <em>publish.</em></h2><p>Whether it is your own channel or a client’s, keep the work of getting a video out in one place.</p></div>
    <div className="pc-audience-list">
      <article className="pc-audience-row"><span className="pc-audience-number">01</span><div><h3>Creators</h3><p>Bring your finished video to the channels where your audience follows you.</p></div><span className="pc-audience-tag">YOUR CHANNELS</span></article>
      <article className="pc-audience-row"><span className="pc-audience-number">02</span><div><h3>Social media managers</h3><p>Prepare platform-specific details and keep publishing results easier to follow.</p></div><span className="pc-audience-tag">CLIENT WORK</span></article>
      <article className="pc-audience-row"><span className="pc-audience-number">03</span><div><h3>Businesses & teams</h3><p>Keep video publishing organised across the social destinations you use.</p></div><span className="pc-audience-tag">TEAM WORKFLOWS</span></article>
    </div>
  </section>;
}

export function LandingInteractions() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const buttons = document.querySelectorAll('.pc-studio-landing :is(.pc-obsidian-primary,.pc-obsidian-nav-cta,.pc-editorial-cta,.pc-editorial-text-cta,.pc-story-text-link)');
    const cleanups = [];
    buttons.forEach((button) => {
      const move = (event) => {
        const box = button.getBoundingClientRect();
        const x = event.clientX - box.left - box.width / 2;
        const y = event.clientY - box.top - box.height / 2;
        gsap.to(button, { x: x * .12, y: y * .12, duration: .35, ease: 'power3.out', overwrite: true });
      };
      const leave = () => gsap.to(button, { x: 0, y: 0, duration: .55, ease: 'elastic.out(1,.55)', overwrite: true });
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerleave', leave);
      cleanups.push(() => { button.removeEventListener('pointermove', move); button.removeEventListener('pointerleave', leave); gsap.killTweensOf(button); });
    });
    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);
  return <div className="pc-liquid-details" aria-hidden="true"><span className="pc-liquid-detail pc-liquid-detail-one"/><span className="pc-liquid-detail pc-liquid-detail-two"/></div>;
}
