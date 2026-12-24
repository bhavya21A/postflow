import { useEffect, useState } from 'react';
import './RapidImageReveal.css';

// The artwork is CSS-built so the entrance never waits for remote media.
export default function RapidImageReveal() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(false);
      return undefined;
    }

    // The page is already rendered underneath; this only times the visual transition.
    const timeout = window.setTimeout(() => setVisible(false), 1280);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="pc-rir" aria-hidden="true">
      <div className="pc-rir-layer pc-rir-layer--one">
        <div className="pc-rir-art pc-rir-art--one" />
        <span className="pc-rir-index">01 / SOURCE</span>
        <span className="pc-rir-word">ONE<br /><em>source.</em></span>
        <span className="pc-rir-foot">A SINGLE MASTER · READY TO MOVE</span>
      </div>
      <div className="pc-rir-layer pc-rir-layer--two">
        <div className="pc-rir-art pc-rir-art--two" />
        <span className="pc-rir-index">02 / FORMAT</span>
        <span className="pc-rir-word">Every<br /><em>format.</em></span>
        <span className="pc-rir-foot">ADAPT WITHOUT STARTING AGAIN</span>
      </div>
      <div className="pc-rir-layer pc-rir-layer--three">
        <div className="pc-rir-art pc-rir-art--three" />
        <span className="pc-rir-index">03 / DESTINATION</span>
        <span className="pc-rir-word">Every<br /><em>where.</em></span>
        <span className="pc-rir-foot">ONE RELEASE · MULTIPLE DESTINATIONS</span>
      </div>
      <div className="pc-rir-layer pc-rir-layer--four">
        <div className="pc-rir-art pc-rir-art--four" />
        <span className="pc-rir-index">POSTCIRCUIT / RELEASE SYSTEM</span>
        <span className="pc-rir-word pc-rir-word--final">Made to<br /><em>move.</em></span>
        <span className="pc-rir-foot">PREPARE · PUBLISH · CONFIRM</span>
      </div>
    </div>
  );
}
