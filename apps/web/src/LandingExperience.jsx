import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ArrowRight, Check, CloudUpload, Facebook, Film, Instagram, Youtube } from 'lucide-react';

const destinations = [
  { id: 'instagram', name: 'Instagram', format: 'Reel', icon: Instagram, caption: 'A little reminder to take the scenic route. 🌿 #SlowMoments' },
  { id: 'youtube', name: 'YouTube', format: 'Short', icon: Youtube, caption: 'The scenic route | A quiet moment outdoors' },
  { id: 'facebook', name: 'Facebook', format: 'Page Reel', icon: Facebook, caption: 'Step away from the rush. Take a moment for yourself.' },
];

const steps = [
  { title: 'Bring in your video', description: 'Start with the file you have already finished. Your source stays at the centre of the workflow.', action: 'Choose destinations' },
  { title: 'Prepare each destination', description: 'Set captions and publishing details for the channel where the video will appear.', action: 'Review sample post' },
  { title: 'Review and publish', description: 'Check the details, choose your channels and publish when the post is ready.', action: 'Replay demo' },
];

export default function LandingExperience() {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState(destinations.map(d => d.id));
  const [activeChannel, setActiveChannel] = useState(destinations[0].id);
  const stage = useRef(null);
  const selectedChannels = destinations.filter(d => selected.includes(d.id));
  const current = selectedChannels.find(d => d.id === activeChannel) || selectedChannels[0];
  const toggle = id => setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
  const go = next => { if (next === 2 && !selected.length) return; setStep(next); };
  const advance = () => {
    if (step === 2) { setSelected(destinations.map(d => d.id)); setActiveChannel(destinations[0].id); setStep(0); }
    else go(step + 1);
  };

  useEffect(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const element = stage.current;
      if (!element) return;
      gsap.fromTo(element, { opacity: .35, y: 12 }, { opacity: 1, y: 0, duration: .4, ease: 'power2.out', clearProps: 'opacity,transform' });
    });
    return () => motion.revert();
  }, [step]);

  return <div className="pc-experience" aria-label="Interactive publishing workflow demonstration">
    <div className="pc-experience-heading"><div><h3>Try the workflow.</h3><p>See how one video becomes a post for each channel.</p></div><span className="pc-experience-note"><i/> Interactive demo · no real publishing</span></div>
    <div className="pc-experience-tabs" role="group" aria-label="Demo steps">
      {steps.map((item, index) => <button key={item.title} type="button" className={step === index ? 'is-active' : ''} aria-pressed={step === index} disabled={index === 2 && selected.length === 0} onClick={() => go(index)}><span>{String(index + 1).padStart(2,'0')}</span><b>{item.title}</b><ArrowRight size={17} aria-hidden="true"/></button>)}
    </div>
    <div className="pc-experience-body" ref={stage}>
      <div className="pc-demo-media">
        <div className="pc-demo-poster" aria-label="Illustrative sample video poster">
          <div className="pc-demo-poster-top"><span>THE SCENIC ROUTE</span><Film size={17}/></div>
          <div className="pc-demo-poster-art" aria-hidden="true"><span/><span/><span/><span/></div>
          <div className="pc-demo-poster-copy"><span>TAKE THE</span><strong>scenic<br/>route.</strong></div>
          <div className="pc-demo-poster-bottom"><Film size={15}/><span>Sample poster · 00:15</span></div>
        </div>
        <div className="pc-demo-file"><Film size={20}/><div><b>scenic-route.mp4</b><small>Sample video · 9:16</small></div><Check size={19}/></div>
      </div>
      <div className="pc-demo-connector" key={step} aria-hidden="true"><i/><span><ArrowRight size={19}/></span><i/></div>
      <div className="pc-demo-controls">
        {step === 0 && <><div className="pc-demo-step-icon"><CloudUpload size={27}/></div><h4>One video. Ready for the next step.</h4><p>{steps[0].description}</p><div className="pc-demo-meta"><span>Format <b>Vertical</b></span><span>Length <b>15 seconds</b></span><span>Source <b>Sample MP4</b></span></div></>}
        {step === 1 && <><h4>Choose your destinations.</h4><p>{steps[1].description}</p><div className="pc-demo-destinations" role="group" aria-label="Sample publishing destinations">{destinations.map(d => <label key={d.id} className={selected.includes(d.id) ? 'is-selected' : ''}><d.icon size={22}/><span><b>{d.name}</b><small>{d.format}</small></span><input type="checkbox" checked={selected.includes(d.id)} onChange={() => toggle(d.id)}/></label>)}</div><small className="pc-demo-hint">{selected.length} selected{selected.length === 0 ? ' · choose at least one' : ''}</small></>}
        {step === 2 && <><h4>Review your sample post.</h4><p>{steps[2].description}</p><div className="pc-demo-preview-tabs" role="group" aria-label="Preview sample platform">{selectedChannels.map(d => <button type="button" key={d.id} className={current?.id === d.id ? 'is-active' : ''} aria-pressed={current?.id === d.id} onClick={() => setActiveChannel(d.id)}><d.icon size={17}/>{d.name}</button>)}</div>{current && <div className="pc-demo-caption"><small>{current.name} · {current.format}</small><p>{current.caption}</p></div>}<span className="pc-demo-ready"><Check size={17}/> {selected.length} {selected.length === 1 ? 'destination' : 'destinations'} ready to review</span></>}
        <button type="button" className="pc-demo-next" onClick={advance} disabled={step === 1 && !selected.length}>{steps[step].action}<ArrowRight size={18}/></button>
      </div>
    </div>
    <div className="pc-demo-progress" aria-hidden="true">{steps.map((item,index) => <i key={item.title} className={index <= step ? 'is-filled' : ''}/>)}</div>
  </div>;
}
