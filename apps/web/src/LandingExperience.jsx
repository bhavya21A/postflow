import { useLayoutEffect, useRef, useState, useId } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, Check, Film, Instagram, Youtube, Facebook, SlidersHorizontal, WandSparkles, ArrowUpRight } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  { name: 'Video', title: 'Bring your video.', description: 'Upload the finished edit, or choose an existing video from your media library.' },
  { name: 'Destinations', title: 'Choose your channels.', description: 'Select Instagram, YouTube or Facebook. Use only the destinations you want.' },
  { name: 'Content', title: 'Make it fit each platform.', description: 'Write your own captions or use caption assistance. Set the details for each channel.' },
  { name: 'Review & publish', title: 'Review. Then publish.', description: 'Confirm the video, content and settings before publishing. Check each channel result in your history.' },
];

// A chamfered frame opens from the center like a cinematic crop, not a logo.
// Matching polygon vertices make the animated cutout interpolate smoothly.
const aperture = (left, top, right, bottom, chamferX, chamferY) => 
  `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${left}% ${top}%, ${right-chamferX}% ${top}%, ${right}% ${top+chamferY}%, ${right}% ${bottom}%, ${left+chamferX}% ${bottom}%, ${left}% ${bottom-chamferY}%, ${left}% ${top}%, 0% 0%)`;
// Landscape imagery is served locally using optimized WebP assets.
export function HeroMotion() {
  const ref = useRef(null);
  const introRef = useRef(null);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const scene = ref.current;
      const cutout = introRef.current;
      if (!scene || !cutout) return;
      const hero = scene.closest('.pc-obsidian-hero');
      if (!hero) return;
      const context = gsap.context(() => {
        const words = hero.querySelectorAll('.pc-hero-word');
        const introText = hero.querySelectorAll('.pc-hero-intro > p, .pc-hero-intro .pc-obsidian-actions, .pc-platform-line');
        const initial = window.scrollY < 60 && !window.location.hash;
        // A paced, three-beat entrance: hold, open the crop, then reveal the page.
        // It never intercepts input, waits for network resources or plays on deep links.
        const sequence = gsap.timeline();
        if (initial) {
          gsap.set(cutout, { autoAlpha: 1, clipPath: aperture(46, 43, 54, 57, 1.3, 2) });
          sequence.to(cutout, { clipPath: aperture(34, 28, 66, 72, 4, 6), duration: .85, ease: 'power3.inOut' }, .55)
            .to(cutout, { clipPath: aperture(-25, -25, 125, 125, 8, 12), duration: 1.15, ease: 'power3.inOut' }, 1.65)
            .to(cutout, { autoAlpha: 0, duration: .15 }, 2.8);
        }
        sequence.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: .17, ease: 'power4.out', clearProps: 'transform' }, initial ? 1.72 : 0)
          .fromTo(introText, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .75, stagger: .12, ease: 'power3.out', clearProps: 'transform,opacity' }, initial ? 2.18 : .18);
        gsap.fromTo('.pc-hero-photo-track', { yPercent: 0, scale: 1 }, { yPercent: 9, scale: 1.18, ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .7 } });
        gsap.to('.pc-hero-title', { y: -38, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .75 } });
      }, hero);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <>
    <div className="pc-hero-scene" ref={ref} aria-hidden="true">
      <div className="pc-hero-photo-track"><img src="/pc-coast.webp" alt="" fetchPriority="high" decoding="async"/></div>
      <div className="pc-hero-scrim"/>
      <div className="pc-hero-grain"/>
    </div>
    <div className="pc-opening-cutout" ref={introRef} aria-hidden="true"/>
  </>;
}

// A photographic editorial sequence, not an interactive publishing demo.
const stageNotes = [
  { label: 'Source video', detail: 'Keep your original edit.', icon: Film },
  { label: 'Destinations', detail: 'Choose the channels that fit.', icon: SlidersHorizontal },
  { label: 'Platform content', detail: 'Give each channel its own caption.', icon: WandSparkles },
  { label: 'Ready to review', detail: 'Check each destination before publishing.', icon: Check },
];

export function EditorialStamp() {
  const pathId = useId();
  return <span className="pc-craft-stamp" aria-hidden="true">
    <svg className="pc-craft-stamp-ring" viewBox="0 0 160 160">
      <defs><path id={pathId} d="M 80,80 m -60,0 a 60,60 0 1,1 120,0 a 60,60 0 1,1 -120,0"/></defs>
      <text textLength="376.9"><textPath href={'#' + pathId}>ONE VIDEO • THREE DESTINATIONS • ONE VIDEO • THREE DESTINATIONS • </textPath></text>
    </svg>
    <span className="pc-craft-stamp-center"><ArrowUpRight size={38} strokeWidth={1.5}/></span>
  </span>;
}

export const landingChannels = [
  { name: 'Instagram', icon: Instagram, format: 'Vertical Reels', description: 'Reels with the option to share to your feed.', treatment: 'portrait' },
  { name: 'YouTube', icon: Youtube, format: 'Shorts or longer videos', description: 'Publish with YouTube-specific settings.', treatment: 'landscape' },
  { name: 'Facebook', icon: Facebook, format: 'Page Reels', description: 'Reels on your connected Facebook Page.', treatment: 'portrait' },
];

export function ChannelFormatStory() {
  const rootRef = useRef(null);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = rootRef.current;
      if (!root) return;
      const context = gsap.context(() => {
        root.querySelectorAll('.pc-format-image').forEach((frame) => {
          gsap.fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'power3.inOut',
            scrollTrigger: { trigger: frame, start: 'top 88%', once: true }, clearProps: 'clipPath' });
        });
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <div className="pc-format-story" ref={rootRef}>
    <div className="pc-format-note"><Film size={17}/> <span>One source, different formats</span></div>
    <div className="pc-format-grid">
      {landingChannels.map(({name, icon: Icon, format, description, treatment}) => <article className={'pc-format-item pc-format-' + treatment} key={name}>
        <div className="pc-format-image"><img src="/pc-mountain.webp" alt="" loading="lazy" decoding="async"/></div>
        <div className="pc-format-copy"><div className="pc-format-meta"><Icon size={25} strokeWidth={1.6}/><h3>{name}</h3></div>
          <strong>{format}</strong><p>{description}</p></div>
      </article>)}
    </div>
  </div>;
}

export default function LandingExperience() {
  const ref = useRef(null);
  const [activeStage, setActiveStage] = useState(0);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = ref.current;
      if (!root) return;
      const context = gsap.context(() => {
        const photo = root.querySelector('.pc-workflow-photo');
        gsap.fromTo(photo, { clipPath: 'inset(12% 8% 12% 8% round 35px)' }, { clipPath: 'inset(0% 0% 0% 0% round 2px)', ease: 'none',
          scrollTrigger: { trigger: root, start: 'top 94%', end: 'top 20%', scrub: .65 } });
        gsap.fromTo(photo.querySelector('img'), { scale: 1.12, yPercent: -2 }, { scale: 1.03, yPercent: 2, ease: 'none',
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: .8 } });
        const rows = [...root.querySelectorAll('.pc-workflow-step')];
        const syncStage = () => {
          const marker = window.innerHeight * .55;
          let index = 0;
          rows.forEach((row, i) => { if (row.getBoundingClientRect().top <= marker) index = i; });
          setActiveStage(previous => previous === index ? previous : index);
        };
        ScrollTrigger.create({ trigger: root, start: 'top 55%', end: 'bottom 55%',
          onUpdate: syncStage, onRefresh: syncStage, onEnter: syncStage, onEnterBack: syncStage,
          onLeave: syncStage, onLeaveBack: syncStage });
        rows.forEach(row => {
          gsap.fromTo(row.querySelector('.pc-workflow-step-copy'), { opacity: .45, y: 24 }, { opacity: 1, y: 0, duration: .65, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 88%', once: true }, clearProps: 'transform,opacity' });
          gsap.fromTo(row.querySelector('.pc-workflow-rule'), { scaleX: .12 }, { scaleX: 1, ease: 'none',
            scrollTrigger: { trigger: row, start: 'top 96%', end: 'top 58%', scrub: .4 } });
        });
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  const stage = stageNotes[activeStage];
  const StageIcon = stage.icon;
  return <div className="pc-workflow-layout pc-craft-workflow" ref={ref}>
    <figure className="pc-workflow-visual">
      <div className="pc-workflow-photo"><img src="/pc-mountain.webp" alt="Misty mountain peaks rising above an autumn forest" loading="lazy" decoding="async"/>
        <div className="pc-workflow-crop" aria-hidden="true"><i/><i/><i/><i/></div>
        <div className="pc-stage-caption" aria-hidden="true">
          <div className="pc-stage-caption-icon"><StageIcon size={22} strokeWidth={1.7}/></div>
          <div key={stage.label} className="pc-stage-caption-copy"><strong>{stage.label}</strong><span>{stage.detail}</span></div>
          <span className="pc-stage-count">{String(activeStage+1).padStart(2,'0')} / 04</span>
        </div>
      </div>
      <div className="pc-stage-progress" aria-hidden="true">{steps.map((s,i)=><span key={s.name} className={i<=activeStage?'is-current':''}/>)}</div>
      <figcaption>One source video. A focused publishing workflow.</figcaption>
    </figure>
    <ol className="pc-workflow-editorial">
      {steps.map((s,i)=><li className={'pc-workflow-step' + (i===activeStage?' is-current':'')} key={s.name}>
        <span className="pc-workflow-rule" aria-hidden="true"/>
        <span className="pc-workflow-step-index">{String(i+1).padStart(2,'0')} <span>{s.name}</span></span>
        <div className="pc-workflow-step-copy"><h3>{s.title}</h3><p>{s.description}</p></div>
        {i === steps.length-1 ? <Check size={22} aria-hidden="true"/> : <ArrowDown size={22} aria-hidden="true"/>}
      </li>)}
    </ol>
  </div>;
}
