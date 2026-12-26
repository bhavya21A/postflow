import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check, CloudUpload, Facebook, Film, Instagram, Play, Youtube } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const destinations = [
  { name: 'Instagram', format: 'Reel', icon: Instagram },
  { name: 'YouTube', format: 'Short', icon: Youtube },
  { name: 'Facebook', format: 'Page Reel', icon: Facebook },
];

// Original geometric motion artwork, built with CSS. No video requests or generated assets.
function MotionArtwork() {
  return <div className="pc-motion-art" aria-hidden="true">
    <div className="pc-art-orb"/>
    <div className="pc-art-horizon"/>
    <div className="pc-art-caption"><span>CREATOR SERIES</span><strong>AFTER<br/>HOURS<span>.</span></strong><small>01 — MOTION STUDY</small></div>
    <div className="pc-art-frame"/>
  </div>;
}

export function HeroMotion() {
  const ref = useRef(null);
  useEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const scene = ref.current;
      if (!scene) return;
      const hero = scene.closest('.pc-obsidian-hero');
      const words = hero.querySelectorAll('.pc-hero-word');
      const context = gsap.context(() => {
        gsap.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: .95, stagger: .15, ease: 'power4.out', clearProps: 'transform' });
        gsap.fromTo(hero.querySelectorAll('.pc-motion-kicker,.pc-obsidian-content > p,.pc-obsidian-actions'), { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: .65, stagger: .12, delay: .28, ease: 'power2.out', clearProps: 'opacity,transform' });
        gsap.fromTo('.pc-hero-film', { opacity: 0, scale: .88, rotate: -9 }, { opacity: 1, scale: 1, rotate: -5, delay: .13, duration: 1.1, ease: 'power3.out' });
        gsap.fromTo('.pc-hero-platform', { opacity: 0, x: -22 }, { opacity: 1, x: 0, stagger: .14, delay: .6, duration: .7, ease: 'power3.out' });
        gsap.fromTo('.pc-hero-beam', { scaleX: 0 }, { scaleX: 1, duration: .8, delay: .45, ease: 'power2.out' });
        gsap.to('.pc-hero-orbit', { rotation: 24, scale: 1.12, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .7 } });
        gsap.to('.pc-hero-assembly', { y: -65, scale: .94, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .7 } });
      }, scene);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <div className="pc-hero-visual" ref={ref} role="img" aria-label="Motion artwork showing one source video connected to Instagram, YouTube and Facebook">
    <div className="pc-hero-orbit" aria-hidden="true"><i/><i/><i/><i/></div>
    <div className="pc-hero-assembly" aria-hidden="true">
      <div className="pc-hero-film">
        <div className="pc-hero-film-top"><Film size={15}/><span>source.mp4</span><span>9:16</span></div>
        <MotionArtwork/>
        <div className="pc-hero-film-bottom"><Play size={13}/><i/><span>00:15</span></div>
      </div>
      <svg className="pc-hero-branches" viewBox="0 0 180 270" preserveAspectRatio="none" aria-hidden="true">
        <g className="pc-hero-beam" fill="none" stroke="currentColor" strokeWidth="1.25"><path d="M0 135 H35 Q55 135 55 115 V45 Q55 25 75 25 H180"/><path d="M0 135 H180"/><path d="M0 135 H35 Q55 135 55 155 V225 Q55 245 75 245 H180"/></g>
      </svg>
      <div className="pc-hero-platforms">{destinations.map(d=><div className="pc-hero-platform" key={d.name}><d.icon size={23}/><div><b>{d.name}</b><small>{d.format}</small></div></div>)}</div>
    </div>
    <span className="pc-hero-visual-caption"><span/> ONE SOURCE / THREE DESTINATIONS</span>
  </div>;
}

export default function LandingExperience() {
  const stage = useRef(null);
  useEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = stage.current;
      if (!root) return;
      const context = gsap.context(() => {
        const timeline = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
          trigger: root, start: 'top 82%', end: 'bottom 62%', scrub: .65,
        } });
        timeline.fromTo('.pc-flow-source', { y: -35, opacity: .15, scale: .92 }, { y: 0, opacity: 1, scale: 1, duration: .25 })
          .fromTo('.pc-flow-upload-fill', { scaleX: 0 }, { scaleX: 1, duration: .24 }, .16)
          .fromTo('.pc-flow-upload-check', { opacity: 0, scale: .5 }, { opacity: 1, scale: 1, duration: .12 }, .39)
          .fromTo('.pc-flow-path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .32, stagger: .045 }, .42)
          .fromTo('.pc-flow-preview', { y: 40, opacity: 0, scale: .94 }, { y: 0, opacity: 1, scale: 1, duration: .28, stagger: .09, ease: 'power2.out' }, .64);
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <div className="pc-flow-stage" ref={stage} aria-label="Illustration of video upload and distribution to three channels">
    <div className="pc-flow-source">
      <div className="pc-flow-source-thumb"><MotionArtwork/></div>
      <div className="pc-flow-file"><div><CloudUpload size={19}/><b>Upload your video</b></div><span>after-hours.mp4 · 9:16</span><div className="pc-flow-upload"><i className="pc-flow-upload-fill"/></div></div>
      <Check className="pc-flow-upload-check" size={22}/>
    </div>
    <svg className="pc-flow-lines" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.3">
        <path className="pc-flow-track" d="M300 0 V28 Q300 40 286 40 H114 Q100 40 100 54 V100"/>
        <path className="pc-flow-track" d="M300 0 V100"/>
        <path className="pc-flow-track" d="M300 0 V28 Q300 40 314 40 H486 Q500 40 500 54 V100"/>
        <path className="pc-flow-path" pathLength="1" d="M300 0 V28 Q300 40 286 40 H114 Q100 40 100 54 V100"/>
        <path className="pc-flow-path" pathLength="1" d="M300 0 V100"/>
        <path className="pc-flow-path" pathLength="1" d="M300 0 V28 Q300 40 314 40 H486 Q500 40 500 54 V100"/>
      </g>
    </svg>
    <div className="pc-flow-destinations">{destinations.map(d=><div className="pc-flow-preview" key={d.name}>
      <div className="pc-flow-device">
        <div className="pc-flow-device-top"><d.icon size={19}/><span>{d.format}</span></div>
        <MotionArtwork/>
        <div className="pc-flow-device-bottom"><i/><i/><i/></div>
      </div>
      <div className="pc-flow-platform-label"><d.icon size={18}/><b>{d.name}</b><small>{d.format}</small></div>
    </div>)}</div>
    <p className="pc-flow-description">One upload. Platform-specific preparation. Review before publishing.</p>
  </div>;
}
