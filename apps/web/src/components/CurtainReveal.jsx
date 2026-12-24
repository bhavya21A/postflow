import { useEffect, useState } from 'react';
import './CurtainReveal.css';

export default function CurtainReveal() {
  const [active, setActive] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setActive(false), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  if (!active) return null;

  return (
    <div className="pc-curtain" aria-hidden="true">
      <div className="pc-curtain-panel pc-curtain-panel--top" />
      <div className="pc-curtain-panel pc-curtain-panel--bottom" />
      <div className="pc-curtain-seam" />
      <span className="pc-curtain-caption">THE LAST STEP AFTER THE EDIT</span>
    </div>
  );
}
