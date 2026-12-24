import { ArrowDown, ArrowUpRight } from 'lucide-react';
import './KineticEditorialHero.css';

export default function ScrollReleaseHero({ onEnter, busy }) {
  return (
    <section className="pwh-hero" id="top">
      <div className="pwh-topline">
        <a className="pwh-wordmark" href="#top" aria-label="PostCircuit home"><span className="pwh-mark"><i/><i/><i/></span>postcircuit</a>
        <span className="pwh-topline-note">A CLEARER WAY TO PUBLISH</span>
        <button className="pwh-nav-login" onClick={onEnter} disabled={busy}>Sign in <ArrowUpRight size={15}/></button>
      </div>
      <div className="pwh-copy">
        <span className="pwh-eyebrow"><i /> THE LAST STEP AFTER THE EDIT</span>
        <h1>One upload.<br/><em>Everywhere.</em></h1>
        <p>One finished video. Every channel, ready to go. Prepare, publish and keep track — all from one place.</p>
        <div className="pwh-actions">
          <button className="pwh-cta" onClick={onEnter} disabled={busy}>{busy ? 'CONNECTING…' : 'ENTER YOUR WORKSPACE'} <ArrowUpRight size={16}/></button>
          <a className="pwh-scroll" href="#what-it-does"><span>DISCOVER POSTCIRCUIT</span><ArrowDown size={14}/></a>
        </div>
      </div>
      <div className="pwh-sculpture" aria-hidden="true">
        <div className="pwh-sculpture-orbit pwh-sculpture-orbit--one"/>
        <div className="pwh-sculpture-orbit pwh-sculpture-orbit--two"/>
        <div className="pwh-liquid-form"><span className="pwh-liquid-highlight"/><span className="pwh-liquid-shadow"/></div>
        <div className="pwh-sculpture-caption"><span>01 / ONE MASTER</span><span>03 / EVERY DESTINATION</span></div>
      </div>
      <div className="pwh-bottomline"><span>PREPARE · PUBLISH · CONFIRM</span><span>MADE FOR THE MOMENT AFTER EXPORT <b>↗</b></span></div>
    </section>
  );
}
