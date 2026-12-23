import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react';
import './KineticEditorialHero.css';

export default function ScrollReleaseHero({ onEnter, busy }) {
  const sectionRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    let context;
    let cancelled = false;
    let gsap;
    let ScrollTrigger;

    const setup = async () => {
      const runtime = await import('gsap');
      const plugin = await import('gsap/ScrollTrigger');
      if (cancelled) return;

      gsap = runtime.gsap;
      ScrollTrigger = plugin.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const compact = window.matchMedia('(max-width: 760px)').matches;

      context = gsap.context(() => {
        const sculpture = section.querySelector('.ke-sculpture');
        const veil = section.querySelector('.ke-veil');
        const light = section.querySelector('.ke-light');
        const phaseOne = section.querySelector('.ke-phase-one');
        const phaseTwo = section.querySelector('.ke-phase-two');
        const phaseThree = section.querySelector('.ke-phase-three');
        const progress = section.querySelector('.ke-progress-fill');
        const intro = section.querySelector('.ke-intro');

        if (reduceMotion || compact) {
          gsap.set([phaseOne, phaseTwo, phaseThree], { clearProps: 'all' });
          gsap.set(phaseOne, { autoAlpha: 1 });
          gsap.set(progress, { scaleX: 1 });
          return;
        }

        gsap.set([phaseTwo, phaseThree], { autoAlpha: 0, y: 22 });
        gsap.set(phaseOne, { autoAlpha: 1, y: 0 });

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=190%',
            pin: true,
            scrub: 1.15,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        timeline
          .to(intro, { y: -34, autoAlpha: 0, duration: 0.48, ease: 'power2.in' }, 0.08)
          .to(sculpture, {
            rotate: 9,
            xPercent: 5,
            yPercent: -3,
            scale: 1.12,
            skewY: -3,
            duration: 1.1,
            ease: 'sine.inOut',
          }, 0.12)
          .to(veil, { xPercent: 12, rotate: -7, scaleY: 1.08, duration: 1.1, ease: 'sine.inOut' }, 0.12)
          .to(light, { xPercent: 155, opacity: 0.9, duration: 1.25, ease: 'power1.inOut' }, 0.1)
          .to(phaseOne, { autoAlpha: 0, y: -18, duration: 0.22 }, 0.62)
          .to(phaseTwo, { autoAlpha: 1, y: 0, duration: 0.28 }, 0.78)
          .to(sculpture, { rotate: -5, xPercent: -4, yPercent: 2, scale: 1.02, skewY: 2, duration: 0.85, ease: 'sine.inOut' }, 1.05)
          .to(light, { xPercent: 260, opacity: 0.35, duration: 0.8, ease: 'sine.inOut' }, 1.05)
          .to(phaseTwo, { autoAlpha: 0, y: -18, duration: 0.2 }, 1.38)
          .to(phaseThree, { autoAlpha: 1, y: 0, duration: 0.28 }, 1.54)
          .to(sculpture, { rotate: 1, xPercent: 0, yPercent: 0, scale: 1.08, skewY: 0, duration: 0.55, ease: 'sine.out' }, 1.55)
          .to(progress, { scaleX: 1, duration: 2.1, ease: 'none' }, 0);
      }, section);

      requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    setup().catch((error) => console.warn('PostCircuit kinetic hero fallback:', error));

    return () => {
      cancelled = true;
      context?.revert();
    };
  }, []);

  return (
    <section className="ke-hero" id="top" ref={sectionRef}>
      <div className="ke-grain" aria-hidden="true" />
      <div className="ke-topline">
        <span>THE RELEASE, REIMAGINED</span>
        <span>BUILT FOR THE MOMENT AFTER THE EDIT</span>
      </div>

      <div className="ke-intro">
        <span className="ke-eyebrow"><i /> THE LAST STEP AFTER THE EDIT</span>
        <h1>One upload.<br /><em>Everywhere.</em></h1>
        <p>Take the finished work out of your timeline and into the world. Prepare, publish and follow every release from one place.</p>
        <div className="ke-actions">
          <button className="ke-cta" onClick={onEnter} disabled={busy}>
            {busy ? 'CONNECTING…' : 'START PUBLISHING'} <ArrowUpRight size={15} />
          </button>
          <a className="ke-scroll" href="#method"><span>SCROLL TO EXPLORE</span><ArrowDown size={14} /></a>
        </div>
      </div>

      <div className="ke-art" aria-hidden="true">
        <div className="ke-art-caption ke-art-caption--top"><span>STUDY Nº 01</span><span>FORM / LIGHT / MOTION</span></div>
        <div className="ke-atmosphere" />
        <div className="ke-sculpture">
          <div className="ke-sheet" />
          <div className="ke-veil" />
          <div className="ke-fold" />
          <div className="ke-shadow" />
          <div className="ke-light" />
        </div>
        <div className="ke-art-ring ke-art-ring--one" />
        <div className="ke-art-ring ke-art-ring--two" />
        <div className="ke-art-caption ke-art-caption--bottom"><span>AN IDEA IN MOTION</span><span>01 — 03</span></div>
      </div>

      <div className="ke-phase-wrap" aria-live="polite">
        <div className="ke-phase ke-phase-one"><Sparkles size={13} /><span>Make room for the work.</span></div>
        <div className="ke-phase ke-phase-two"><Sparkles size={13} /><span>Give every release its moment.</span></div>
        <div className="ke-phase ke-phase-three"><Sparkles size={13} /><span>Know what made it out.</span></div>
      </div>

      <div className="ke-footer">
        <span>01 / PREPARE <i>—</i> 02 / PUBLISH <i>—</i> 03 / CONFIRM</span>
        <span>SCROLL TO MOVE THROUGH THE STORY <b>↓</b></span>
      </div>
      <div className="ke-progress"><span className="ke-progress-fill" /></div>
    </section>
  );
}
