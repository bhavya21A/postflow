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
        const introText = hero.querySelectorAll('.pc-hero-intro > p, .pc-hero-intro .pc-obsidian-actions, .pc-studio-hero-aside');
        const initial = window.scrollY < 60 && !window.location.hash;
        // A paced, three-beat entrance: hold, open the crop, then reveal the page.
        // It never intercepts input, waits for network resources or plays on deep links.
        const sequence = gsap.timeline();
        if (initial) {
          // Start with the dome aperture already transparent over the hero image.
          // Only the surrounding dark mask expands away; there is no white-to-transparent fade.
          gsap.set(cutout, { autoAlpha: 1, clipPath: aperture(32, 38, 68, 100, 14, 20) });
          sequence.to(cutout, { clipPath: aperture(20, 24, 80, 112, 18, 24), duration: 1.05, ease: 'power3.inOut' }, .55)
            .to(cutout, { clipPath: aperture(-25, -25, 125, 125, 8, 12), duration: 1.15, ease: 'power3.inOut' }, 1.6)
            .to(cutout, { autoAlpha: 0, duration: .01 }, 2.75);
        }
        sequence.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: .17, ease: 'power4.out', clearProps: 'transform' }, initial ? 1.72 : 0)
          .fromTo(introText, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .75, stagger: .12, ease: 'power3.out', clearProps: 'transform,opacity' }, initial ? 2.18 : .18);
        const photo = hero.querySelector('.pc-studio-hero-image');
        sequence.fromTo(photo, { clipPath: 'inset(12% 12% 12% 12% round 30px)', opacity: 0 }, { clipPath: 'inset(-20% -20% -20% -20% round 30px)', opacity: 1, duration: 1.05, ease: 'power3.out', clearProps: 'clipPath,opacity' }, initial ? 1.85 : .08);
        const spark = hero.querySelector('.pc-studio-spark');
        sequence.fromTo(spark, { rotation: -105, scale: .25, opacity: 0 }, { rotation: -12, scale: 1, opacity: 1, duration: .9, ease: 'back.out(1.3)', clearProps: 'transform,opacity' }, initial ? 2.15 : .2);
        gsap.to(spark, { rotation: 145, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .8 } });
        gsap.fromTo(photo.querySelector('img'), { scale: 1 }, { scale: 1.11, ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .7 } });

      }, hero);
      return () => context.revert();
    });
    // Fine-pointer depth is purely decorative; no tilt on touch or reduced-motion devices.
    motion.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const photo = ref.current?.closest('.pc-obsidian-hero')?.querySelector('.pc-studio-hero-image');
      if (!photo) return;
      gsap.set(photo, { transformPerspective: 1100 });
      const rotateX = gsap.quickTo(photo, 'rotationX', { duration: .5, ease: 'power3.out' });
      const rotateY = gsap.quickTo(photo, 'rotationY', { duration: .5, ease: 'power3.out' });
      let bounds;
      const enter = () => { bounds = photo.getBoundingClientRect(); };
      const move = (event) => {
        if (!bounds) return;
        rotateX(gsap.utils.clamp(-4, 4, (0.5 - (event.clientY - bounds.top) / bounds.height) * 8));
        rotateY(gsap.utils.clamp(-4, 4, ((event.clientX - bounds.left) / bounds.width - 0.5) * 8));
      };
      const leave = () => { bounds = null; rotateX(0); rotateY(0); };
      photo.addEventListener('pointerenter', enter);
      photo.addEventListener('pointermove', move);
      photo.addEventListener('pointerleave', leave);
      return () => {
        photo.removeEventListener('pointerenter', enter);
        photo.removeEventListener('pointermove', move);
        photo.removeEventListener('pointerleave', leave);
      };
    });
    return () => motion.revert();
  }, []);
  return <>
    <div ref={ref} aria-hidden="true"/>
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
  const [youtubeFormat, setYoutubeFormat] = useState('landscape');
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
        <div className={'pc-format-image' + (name === 'YouTube' && youtubeFormat === 'portrait' ? ' pc-format-short-preview' : '')}><img src="/pc-mountain.webp" alt="" loading="lazy" decoding="async"/><span className="pc-format-ratio" aria-hidden="true">{name === 'YouTube' && youtubeFormat === 'landscape' ? '16:9' : '9:16'}</span></div>
        <div className="pc-format-copy"><div className="pc-format-meta"><Icon size={25} strokeWidth={1.6}/><h3>{name}</h3></div>
          <strong>{format}</strong><p>{description}</p>
          {name === 'YouTube' && <div className="pc-format-switch" role="group" aria-label="YouTube format preview">
            <button type="button" aria-pressed={youtubeFormat === 'landscape'} onClick={() => setYoutubeFormat('landscape')}>Video</button>
            <button type="button" aria-pressed={youtubeFormat === 'portrait'} onClick={() => setYoutubeFormat('portrait')}>Short</button>
          </div>}</div>
      </article>)}
    </div>
  </div>;
}

export default function LandingExperience() {
  const ref = useRef(null);
  const [activeStage, setActiveStage] = useState(0);
  const scrollStage = useRef(-1);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = ref.current;
      if (!root) return;
      const context = gsap.context(() => {
        const photo = root.querySelector('.pc-workflow-photo');
        gsap.fromTo(photo, { clipPath: 'inset(12% 8% 12% 8% round 35px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none',
          scrollTrigger: { trigger: root, start: 'top 94%', end: 'top 20%', scrub: .65 } });
        gsap.fromTo(photo.querySelector('img'), { scale: 1.12, yPercent: -2 }, { scale: 1.03, yPercent: 2, ease: 'none',
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: .8 } });
        const rows = [...root.querySelectorAll('.pc-workflow-step')];
        const syncStage = () => {
          if (window.innerWidth <= 850) return;
          const marker = window.innerHeight * .55;
          let index = 0;
          rows.forEach((row, i) => { if (row.getBoundingClientRect().top <= marker) index = i; });
          if (scrollStage.current !== index) {
            scrollStage.current = index;
            setActiveStage(index);
          }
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
      <div className="pc-workflow-photo" data-stage={activeStage}><img src="/pc-editor.webp" alt="Video editor working at a monitor in a dark editing studio" loading="lazy" decoding="async"/>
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
        <button type="button" className="pc-workflow-select" aria-pressed={i === activeStage} onClick={() => setActiveStage(i)}>
          <span className="pc-workflow-step-index">{String(i+1).padStart(2,'0')} <span>{s.name}</span></span>
          <span className="pc-workflow-step-copy"><strong>{s.title}</strong><span className="pc-workflow-description">{s.description}</span>
            <span className="pc-workflow-selection-note">{stageNotes[i].detail}</span>
          </span>
          {i === steps.length-1 ? <Check size={22} aria-hidden="true"/> : <ArrowDown size={22} aria-hidden="true"/>}
        </button>
      </li>)}
    </ol>
  </div>;
}
