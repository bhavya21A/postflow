import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import './KineticEditorialHero.css';
import RapidImageReveal from './RapidImageReveal.jsx';

function ParticleWaterfall({ progressRef }) {
  const canvasRef = useRef(null);
  const hostRef = useRef(null);
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const pulseRef = useRef({ x: 0, y: 0, started: -10000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = window.matchMedia('(max-width: 760px)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;
    let particles = [];
    const count = compact ? 150 : 360;
    const lanes = compact ? [0.57, 0.82] : [0.53, 0.68, 0.83, 0.96];

    const random = (seed) => {
      const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };

    const seedParticles = () => {
      particles = Array.from({ length: count }, (_, index) => {
        const lane = index % lanes.length;
        return {
          lane,
          x: lanes[lane] + (random(index + 1) - 0.5) * (compact ? 0.105 : 0.075),
          y: random(index + 31) * 1.2 - 0.1,
          speed: 0.045 + random(index + 71) * 0.105,
          size: 0.45 + random(index + 101) * 1.25,
          alpha: 0.16 + random(index + 151) * 0.62,
          phase: random(index + 211) * Math.PI * 2,
          drift: 3 + random(index + 251) * 15,
          warm: random(index + 307),
        };
      });
    };

    const draw = (time, staticFrame = false) => {
      if (!ctx || !width || !height) return;
      const progress = progressRef.current;
      ctx.clearRect(0, 0, width, height);

      lanes.forEach((lane, index) => {
        const x = lane * width;
        const band = compact ? width * 0.09 : width * 0.065;
        const gradient = ctx.createLinearGradient(x - band, 0, x + band, height);
        gradient.addColorStop(0, 'rgba(211,128,94,0)');
        gradient.addColorStop(0.38, 'rgba(211,128,94,0.075)');
        gradient.addColorStop(0.72, 'rgba(211,128,94,0.035)');
        gradient.addColorStop(1, 'rgba(211,128,94,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - band, 0, band * 2, height);

        ctx.beginPath();
        ctx.moveTo(x, -20);
        ctx.bezierCurveTo(
          x + Math.sin(time * 0.00025 + index) * 12, height * 0.34,
          x - Math.cos(time * 0.0002 + index) * 9, height * 0.68,
          x + Math.sin(time * 0.0003 + index) * 15, height + 20
        );
        ctx.strokeStyle = 'rgba(224,157,119,0.075)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      });

      const pulseAge = (time - pulseRef.current.started) / 900;
      if (pulseAge >= 0 && pulseAge <= 1) {
        const radius = pulseAge * Math.max(width, height) * 0.72;
        ctx.beginPath();
        ctx.arc(pulseRef.current.x, pulseRef.current.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(225,145,105,${(1 - pulseAge) * 0.28})`;
        ctx.lineWidth = 1.2 + (1 - pulseAge) * 2;
        ctx.stroke();
      }

      particles.forEach((particle) => {
        const flow = staticFrame ? 0 : elapsed * particle.speed * (0.55 + progress * 1.45);
        const y = ((particle.y * height + flow) % (height + 40)) - 20;
        const wave = Math.sin(time * 0.00055 + particle.phase) * particle.drift;
        let x = particle.x * width + wave;

        if (pointerRef.current.active) {
          const dx = x - pointerRef.current.x;
          const dy = y - pointerRef.current.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 125 && distance > 0) {
            const force = (1 - distance / 125) * (compact ? 5 : 13);
            x += (dx / distance) * force;
          }
        }

        const tail = 5 + particle.speed * 115 + progress * 12;
        const alpha = particle.alpha * (0.62 + 0.38 * Math.sin(time * 0.0011 + particle.phase));
        const color = particle.warm > 0.78 ? '242,190,145' : particle.warm > 0.35 ? '202,112,82' : '157,81,68';
        const trail = ctx.createLinearGradient(x, y - tail, x, y + 2);
        trail.addColorStop(0, `rgba(${color},0)`);
        trail.addColorStop(0.72, `rgba(${color},${alpha * 0.32})`);
        trail.addColorStop(1, `rgba(${color},${alpha})`);
        ctx.strokeStyle = trail;
        ctx.lineWidth = particle.size * 0.55;
        ctx.beginPath();
        ctx.moveTo(x, y - tail);
        ctx.lineTo(x + wave * 0.08, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, particle.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color},${alpha})`;
        ctx.fill();

        if (particle.warm > 0.94) {
          ctx.beginPath();
          ctx.arc(x, y, particle.size * 3.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(224,142,102,${alpha * 0.075})`;
          ctx.fill();
        }
      });
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.8);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
      draw(0, true);
    };

    const tick = (time) => {
      if (!lastTime) lastTime = time;
      elapsed += Math.min(40, time - lastTime);
      lastTime = time;
      draw(time);
      frame = requestAnimationFrame(tick);
    };

    const onPointerMove = (event) => {
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointerRef.current = { x, y, active: true };
      host.style.setProperty('--pointer-x', `${(x / rect.width) * 100}%`);
      host.style.setProperty('--pointer-y', `${(y / rect.height) * 100}%`);
    };
    const onPointerLeave = () => { pointerRef.current.active = false; };
    const onPointerDown = (event) => {
      const rect = host.getBoundingClientRect();
      pulseRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, started: performance.now() };
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave);
    host.addEventListener('pointerdown', onPointerDown);
    resize();
    if (!reduceMotion) frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      host.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <div className="pwh-flow" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} className="pwh-canvas" />
      <div className="pwh-flow-vignette" />
      <div className="pwh-fragments" aria-hidden="true">
        <span className="pwh-fragment pwh-fragment--one"><i>9:16</i><b>SHORTS</b></span>
        <span className="pwh-fragment pwh-fragment--two"><i>REEL / 02</i><b>VERTICAL</b></span>
        <span className="pwh-fragment pwh-fragment--three"><i>16:9</i><b>MASTER</b></span>
      </div>
      <div className="pwh-flow-label pwh-flow-label--top"><span>LIVE DISTRIBUTION FIELD</span><i>01 / 04</i></div>
      <div className="pwh-flow-label pwh-flow-label--bottom"><span>ONE SOURCE · CONTINUOUS FLOW</span><i>SCROLL TO MOVE ↓</i></div>
    </div>
  );
}

export default function ScrollReleaseHero({ onEnter, busy }) {
  const sectionRef = useRef(null);
  const flowProgressRef = useRef(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    let cancelled = false;
    let context;

    const setup = async () => {
      const [{ gsap }, plugin] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelled) return;
      const ScrollTrigger = plugin.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const compact = window.matchMedia('(max-width: 760px)').matches;
      if (reduceMotion || compact) return;

      context = gsap.context(() => {
        const stage = section.querySelector('.pwh-flow');
        const intro = section.querySelector('.pwh-copy');
        const fill = section.querySelector('.pwh-progress-fill');
        gsap.set(fill, { scaleX: 0, transformOrigin: 'left center' });

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=115%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              flowProgressRef.current = self.progress;
              stage?.style.setProperty('--flow-progress', self.progress.toFixed(3));
              if (fill) gsap.set(fill, { scaleX: self.progress });
            },
          },
        });
        timeline
          .to(stage, { scale: 1.075, y: -18, duration: 1, ease: 'none' }, 0)
          .to(intro, { y: -12, duration: 1, ease: 'none' }, 0);
      }, section);
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    setup().catch((error) => console.warn('PostCircuit particle hero fallback:', error));
    return () => {
      cancelled = true;
      context?.revert();
    };
  }, []);

  return (
    <section className="pwh-hero" id="top" ref={sectionRef}>
      <RapidImageReveal />
      <div className="pwh-grain" aria-hidden="true" />
      <div className="pwh-topline">
        <span>THE RELEASE, REIMAGINED</span>
        <span>FROM ONE MASTER TO EVERY DESTINATION</span>
      </div>
      <div className="pwh-copy">
        <span className="pwh-eyebrow"><i /> THE LAST STEP AFTER THE EDIT</span>
        <h1>One upload.<br /><em>Everywhere.</em></h1>
        <p>Take the finished work out of your timeline and into the world. Prepare, publish and follow every release from one place.</p>
        <div className="pwh-actions">
          <button className="pwh-cta" onClick={onEnter} disabled={busy}>
            {busy ? 'CONNECTING…' : 'START PUBLISHING'} <ArrowUpRight size={15} />
          </button>
          <a className="pwh-scroll" href="#method"><span>SCROLL TO EXPLORE</span><ArrowDown size={14} /></a>
        </div>
      </div>
      <ParticleWaterfall progressRef={flowProgressRef} />
      <div className="pwh-side-note"><span>PREPARE</span><i>—</i><span>PUBLISH</span><i>—</i><span>CONFIRM</span></div>
      <div className="pwh-footer">
        <span>ONE MASTER. EVERY RELEASE.</span>
        <span>SCROLL TO MOVE THROUGH THE FLOW <b>↓</b></span>
      </div>
      <div className="pwh-progress"><span className="pwh-progress-fill" /></div>
    </section>
  );
}
