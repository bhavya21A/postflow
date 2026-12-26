import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock3, Facebook, FileVideo2, Film, Instagram, LayoutDashboard, Plus, Settings2, ShieldCheck, Youtube } from 'lucide-react';
import samplePhoto from './landing-photo.js';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  { name: 'Video', title: 'Bring your video.', description: 'Upload the finished edit, or choose an existing video from your media library.' },
  { name: 'Destinations', title: 'Choose your channels.', description: 'Select Instagram, YouTube or Facebook. Use only the destinations you want.' },
  { name: 'Content', title: 'Make it fit each platform.', description: 'Write your own captions or use caption assistance. Set the details for each channel.' },
  { name: 'Review & publish', title: 'Review. Then publish.', description: 'Confirm the video, content and settings before publishing. Check each channel result in your history.' },
];
const destinations = [
  { name: 'Instagram', detail: 'Reel · Share to feed', icon: Instagram },
  { name: 'YouTube', detail: 'Public · Not made for kids', icon: Youtube },
  { name: 'Facebook', detail: 'Page Reel', icon: Facebook },
];
const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Create post', icon: Plus },
  { name: 'Media library', icon: Film },
  { name: 'Publishing history', icon: Clock3 },
  { name: 'Terms & storage', icon: ShieldCheck },
];

// A static, sanitized product illustration based on the actual Create Post
// review step. Never mounts the authenticated composer or calls any API.
export function ProductShowcase() {
  const ref = useRef(null);
  useEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = ref.current;
      if (!root) return;
      const hero = root.closest('.pc-obsidian-hero');
      const context = gsap.context(() => {
        gsap.fromTo(hero.querySelectorAll('.pc-hero-word'), { yPercent: 110 }, { yPercent: 0, duration: .95, stagger: .13, ease: 'power4.out', clearProps: 'transform' });
        gsap.fromTo(hero.querySelectorAll('.pc-hero-intro > p, .pc-hero-intro .pc-obsidian-actions'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .65, delay: .2, stagger: .1, ease: 'power2.out', clearProps: 'transform,opacity' });
        gsap.fromTo('.pc-product-window', { y: 35, clipPath: 'inset(3% 0 0 0)' }, { y: 0, clipPath: 'inset(0% 0 0 0)', duration: 1.05, delay: .16, ease: 'power3.out', clearProps: 'transform,clipPath' });
        gsap.fromTo('.pc-product-photo img', { scale: 1.10, yPercent: -2 }, { scale: 1, yPercent: 2, ease: 'none', scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: .65 } });
        gsap.to('.pc-product-window', { y: -16, ease: 'none', scrollTrigger: { trigger: root, start: 'top 20%', end: 'bottom top', scrub: .6 } });
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <figure className="pc-product-showcase" ref={ref}>
    <div className="pc-product-stage">
      <div className="pc-product-window" role="img" aria-label="Illustrative PostCircuit Create post screen: review a sample video and settings for Instagram, YouTube and Facebook">
        <aside className="pc-shot-sidebar" aria-hidden="true">
          <div className="pc-shot-brand"><img src="/postcircuit-mark.svg" alt=""/><b>postcircuit</b></div>
          <div className="pc-shot-workspace"><span>C</span><div><b>My workspace</b><small>Personal space</small></div><ChevronDown size={13}/></div>
          <div className="pc-shot-nav">{navigation.map(n=><span key={n.name} className={n.name === 'Create post' ? 'active' : ''}><n.icon size={16}/>{n.name}</span>)}</div>
          <span className="pc-shot-settings"><Settings2 size={16}/>Settings</span>
        </aside>
        <div className="pc-shot-main" aria-hidden="true">
          <div className="pc-shot-top"><span>Workspace <i>/</i> <b>Create post</b></span><span className="pc-shot-draft"><Check size={14}/> Local draft</span></div>
          <div className="pc-shot-content">
            <div className="pc-shot-title"><h3>Create post<span>.</span></h3><p>Prepare one video for the channels you choose.</p></div>
            <div className="pc-shot-steps">{steps.map((s,i)=><span className={i===3?'current':'done'} key={s.name}><i>{i===3?4:<Check size={13}/>}</i>{s.name}</span>)}</div>
            <div className="pc-shot-review">
              <div className="pc-shot-review-main">
                <h4>Review &amp; publish</h4>
                <p>Check your video, destinations and settings before posting.</p>
                <div className="pc-shot-file"><FileVideo2 size={21}/><div><b>mountain-journal.mp4</b><small>Original video · 9:16</small></div><span>Edit video</span></div>
                <div className="pc-shot-destinations">{destinations.map(d=><div key={d.name}><d.icon size={20}/><div><b>{d.name}</b><small>{d.detail}</small></div><span>Settings</span><ChevronDown size={15}/></div>)}</div>
                <div className="pc-shot-publish"><small>Step 4 of 4</small><span>Publish to 3 channels <ArrowRight size={16}/></span></div>
              </div>
              <aside className="pc-shot-preview">
                <div><b>Post preview</b><span><Instagram size={15}/> Instagram</span></div>
                <div className="pc-product-photo"><img src={samplePhoto} alt="" loading="eager" decoding="async"/></div>
                <p>A little time away from the city.</p>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </div>
    <figcaption><span>PostCircuit — Create post, illustrated with sample content.</span><span>Photo: <a href="https://unsplash.com/@samferrara" target="_blank" rel="noreferrer">Sam Ferrara / Unsplash</a></span></figcaption>
  </figure>;
}

export default function LandingExperience() {
  const ref = useRef(null);
  useEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = ref.current;
      if (!root) return;
      const context = gsap.context(() => {
        root.querySelectorAll('.pc-workflow-step').forEach(row => {
          gsap.fromTo(row.querySelector('.pc-workflow-step-copy'), { opacity: .15, y: 22 }, { opacity: 1, y: 0, duration: .65, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 86%', once: true }, clearProps: 'transform,opacity' });
          gsap.fromTo(row.querySelector('.pc-workflow-rule'), { scaleX: 0 }, { scaleX: 1, duration: .75, ease: 'power2.out', scrollTrigger: { trigger: row, start: 'top 92%', once: true } });
        });
      }, root);
      return () => context.revert();
    });
    return () => motion.revert();
  }, []);
  return <ol className="pc-workflow-editorial" ref={ref}>
    {steps.map((s,i)=><li className="pc-workflow-step" key={s.name}>
      <span className="pc-workflow-rule" aria-hidden="true"/>
      <span className="pc-workflow-step-index">{String(i+1).padStart(2,'0')} <span>{s.name}</span></span>
      <div className="pc-workflow-step-copy"><h3>{s.title}</h3><p>{s.description}</p></div>
      {i === steps.length-1 ? <Check size={25} aria-hidden="true"/> : <ArrowDown size={25} aria-hidden="true"/>}
    </li>)}
  </ol>;
}
