import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, Check } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  { name: 'Video', title: 'Bring your video.', description: 'Upload the finished edit, or choose an existing video from your media library.' },
  { name: 'Destinations', title: 'Choose your channels.', description: 'Select Instagram, YouTube or Facebook. Use only the destinations you want.' },
  { name: 'Content', title: 'Make it fit each platform.', description: 'Write your own captions or use caption assistance. Set the details for each channel.' },
  { name: 'Review & publish', title: 'Review. Then publish.', description: 'Confirm the video, content and settings before publishing. Check each channel result in your history.' },
];

// Pure presentation: the opening aperture is an abstract shape, not a logo.
// Landscape imagery is served locally using optimized WebP assets.
export function HeroMotion() {
  const ref = useRef(null);
  const introRef = useRef(null);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const scene = ref.current;
      const iris = introRef.current;
      if (!scene || !iris) return;
      const hero = scene.closest('.pc-obsidian-hero');
      if (!hero) return;
      let removePointerMotion = () => {};
      const context = gsap.context(() => {
        const words = hero.querySelectorAll('.pc-hero-word');
        const introText = hero.querySelectorAll('.pc-hero-intro > p, .pc-hero-intro .pc-obsidian-actions, .pc-platform-line');
        const initial = window.scrollY < 60 && !window.location.hash;
        // This is a bounded entrance transition, not a loading gate.
        // It cannot block clicks, wheel or keyboard, even if an image fails.
        const sequence = gsap.timeline();
        if (initial) {
          gsap.set(iris, { autoAlpha: 1, '--iris-x': '11px', '--iris-y': '11px' });
          sequence.to(iris, { '--iris-x': Math.ceil(window.innerWidth * .93) + 'px', '--iris-y': Math.ceil(window.innerHeight * .93) + 'px', duration: 1.05, ease: 'power4.inOut' }, 0.06)
            .to(iris, { autoAlpha: 0, duration: .12 }, 1.04);
        }
        sequence.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: .15, ease: 'power4.out', clearProps: 'transform' }, initial ? .34 : 0)
          .fromTo(introText, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .7, stagger: .11, ease: 'power3.out', clearProps: 'transform,opacity' }, initial ? .62 : .18)
          .fromTo(scene.querySelector('.pc-liquid-lens'), { scale: .75, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.05, ease: 'power3.out' }, initial ? .48 : .12);
        gsap.fromTo('.pc-hero-photo-track', { yPercent: 0, scale: 1 }, { yPercent: 9, scale: 1.18, ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .7 } });
        gsap.to('.pc-hero-title', { y: -38, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .75 } });
        gsap.to('.pc-liquid-wrap', { yPercent: -18, rotate: -13, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .85 } });
        if (window.matchMedia('(pointer: fine)').matches) {
          const lens = scene.querySelector('.pc-liquid-lens');
          const xTo = gsap.quickTo(lens, 'x', { duration: .85, ease: 'power3.out' });
          const yTo = gsap.quickTo(lens, 'y', { duration: .85, ease: 'power3.out' });
          const move = event => {
            const bounds = hero.getBoundingClientRect();
            xTo(((event.clientX - bounds.left) / bounds.width - .5) * 42);
            yTo(((event.clientY - bounds.top) / bounds.height - .5) * 36);
          };
          const reset = () => { xTo(0); yTo(0); };
          hero.addEventListener('pointermove', move, { passive: true });
          hero.addEventListener('pointerleave', reset);
          removePointerMotion = () => {
            hero.removeEventListener('pointermove', move);
            hero.removeEventListener('pointerleave', reset);
            xTo.tween.kill();
            yTo.tween.kill();
          };
        }
      }, hero);
      return () => { removePointerMotion(); context.revert(); };
    });
    return () => motion.revert();
  }, []);
  return <>
    <div className="pc-hero-scene" ref={ref} aria-hidden="true">
      <div className="pc-hero-photo-track"><img src="/pc-coast.webp" alt="" fetchPriority="high" decoding="async"/></div>
      <div className="pc-hero-scrim"/>
      <div className="pc-liquid-wrap"><div className="pc-liquid-lens"/></div>
      <div className="pc-hero-grain"/>
    </div>
    <div className="pc-opening-iris" ref={introRef} aria-hidden="true"/>
  </>;
}

export default function LandingExperience() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = ref.current;
      if (!root) return;
      const context = gsap.context(() => {
        const photo = root.querySelector('.pc-workflow-photo');
        gsap.fromTo(photo, { clipPath: 'inset(12% 8% 12% 8% round 35px)' }, { clipPath: 'inset(0% 0% 0% 0% round 2px)', ease: 'none',
          scrollTrigger: { trigger: root, start: 'top 94%', end: 'top 20%', scrub: .65 } });
        gsap.fromTo(photo.querySelector('img'), { scale: 1.17, yPercent: -3 }, { scale: 1.03, yPercent: 3, ease: 'none',
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: .8 } });
        root.querySelectorAll('.pc-workflow-step').forEach(row => {
          gsap.fromTo(row.querySelector('.pc-workflow-step-copy'), { opacity: .25, y: 32 }, { opacity: 1, y: 0, duration: .75, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 88%', once: true }, clearProps: 'transform,opacity' });
          gsap.fromTo(row.querySelector('.pc-workflow-rule'), { scaleX: .06 }, { scaleX: 1, ease: 'none',
            scrollTrigger: { trigger: row, start: 'top 96%', end: 'top 58%', scrub: .4 } });
        });
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <div className="pc-workflow-layout" ref={ref}>
    <figure className="pc-workflow-visual">
      <div className="pc-workflow-photo"><img src="/pc-mountain.webp" alt="Misty mountain peaks rising above an autumn forest" loading="lazy" decoding="async"/></div>
    </figure>
    <ol className="pc-workflow-editorial">
      {steps.map((s,i)=><li className="pc-workflow-step" key={s.name}>
        <span className="pc-workflow-rule" aria-hidden="true"/>
        <span className="pc-workflow-step-index">{String(i+1).padStart(2,'0')} <span>{s.name}</span></span>
        <div className="pc-workflow-step-copy"><h3>{s.title}</h3><p>{s.description}</p></div>
        {i === steps.length-1 ? <Check size={22} aria-hidden="true"/> : <ArrowDown size={22} aria-hidden="true"/>}
      </li>)}
    </ol>
  </div>;
}
