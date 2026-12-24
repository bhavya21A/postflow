import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import './KineticEditorialHero.css';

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
    if (!ctx) return undefined;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = window.matchMedia('(max-width: 760px)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;
    let particles = [];
    const count = compact ? 190 : 430;

    const random = (seed) => {
      const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };

    const streamX = (y, phase = 0) => {
      const depth = y / Math.max(height, 1);
      return width * (0.61 + Math.sin(depth * 4.1 + phase) * 0.115
        + Math.sin(depth * 8.2 + phase * 0.7) * 0.025);
    };

    const seedParticles = () => {
      particles = Array.from({ length: count }, (_, index) => ({
        progress: random(index + 13),
        offset: (random(index + 29) - 0.5) * (compact ? width * 0.38 : width * 0.34),
        speed: 0.075 + random(index + 47) * 0.19,
        size: 0.45 + random(index + 71) * 1.35,
        alpha: 0.2 + random(index + 89) * 0.62,
        phase: random(index + 107) * Math.PI * 2,
        trail: 5 + random(index + 131) * 22,
        red: random(index + 157) > 0.57,
      }));
    };

    const draw = (time, staticFrame = false) => {
      if (!width || !height) return;
      const progress = progressRef.current || 0;
      ctx.clearRect(0, 0, width, height);

      // One continuous, winding current: the paths stay connected instead of
      // splitting into floating cards or decorative geometric fragments.
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        for (let step = 0; step <= 48; step += 1) {
          const y = (step / 48) * height;
          const x = streamX(y) + side * width * (compact ? 0.19 : 0.16);
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = side < 0 ? 'rgba(35,29,30,0.075)' : 'rgba(197,31,43,0.11)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });

      const pulseAge = (time - pulseRef.current.started) / 850;
      if (pulseAge >= 0 && pulseAge <= 1) {
        const radius = pulseAge * Math.max(width, height) * 0.58;
        ctx.beginPath();
        ctx.arc(pulseRef.current.x, pulseRef.current.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(197,31,43,${(1 - pulseAge) * 0.24})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      particles.forEach((particle) => {
        const travel = staticFrame ? 0 : elapsed * particle.speed * (0.52 + progress * 1.55);
        const y = ((particle.progress * (height + 60) + travel) % (height + 60)) - 30;
        const wave = Math.sin(y / Math.max(height, 1) * 4.1 + particle.phase) * width * 0.018;
        let x = streamX(y, particle.phase * 0.08) + particle.offset + wave;

        if (pointerRef.current.active) {
          const dx = x - pointerRef.current.x;
          const dy = y - pointerRef.current.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 115 && distance > 0) {
            const force = (1 - distance / 115) * (compact ? 7 : 15);
            x += (dx / distance) * force;
            // A small vertical response makes the field feel tactile, not like
            // a cursor spotlight painted over a static background.
          }
        }

        const tail = particle.trail + progress * 13;
        const alpha = particle.alpha * (0.72 + 0.28 * Math.sin(time * 0.001 + particle.phase));
        const color = particle.red ? '197,31,43' : '40,33,34';
        const trail = ctx.createLinearGradient(x, y - tail, x, y + 2);
        trail.addColorStop(0, `rgba(${color},0)`);
        trail.addColorStop(0.76, `rgba(${color},${alpha * 0.28})`);
        trail.addColorStop(1, `rgba(${color},${alpha})`);
        ctx.strokeStyle = trail;
        ctx.lineWidth = Math.max(0.55, particle.size * 0.65);
        ctx.beginPath();
        ctx.moveTo(x - wave * 0.08, y - tail);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, particle.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color},${alpha})`;
        ctx.fill();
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
      pointerRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        active: true,
      };
    };
    const onPointerLeave = () => { pointerRef.current.active = false; };
    const onPointerDown = (event) => {
      const rect = host.getBoundingClientRect();
      pulseRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        started: performance.now(),
      };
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
      <div className="pwh-flow-label pwh-flow-label--top">
        <span>ONE CONTINUOUS RELEASE</span><i>01 / 03</i>
      </div>
      <div className="pwh-flow-label pwh-flow-label--bottom">
        <span>PREPARE · PUBLISH · CONFIRM</span><i>SCROLL TO MOVE ↓</i>
      </div>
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
