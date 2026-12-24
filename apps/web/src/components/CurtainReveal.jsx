import { useEffect, useState } from 'react';
import './CurtainReveal.css';

export default function CurtainReveal({ hold = false }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (hold) return undefined;
    const timer = window.setTimeout(() => setVisible(false), 1650);
    return () => window.clearTimeout(timer);
  }, [hold]);
  if (!visible) return null;
  return (
    <div className="pc-fill-loader" aria-label="Loading PostCircuit" role="status">
      <div className="pc-fill-lockup">
        <svg className="pc-fill-vessel" viewBox="0 0 120 150" role="img" aria-label="Glass vessel filling with red liquid">
          <defs>
            <clipPath id="pc-vessel-clip"><path d="M43 10 H77 V25 C77 34 88 43 91 55 L103 124 C105 136 97 143 85 143 H35 C23 143 15 136 17 124 L29 55 C32 43 43 34 43 25 Z"/></clipPath>
            <linearGradient id="pc-glass" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".95"/><stop offset=".38" stopColor="#ffffff" stopOpacity=".14"/><stop offset=".72" stopColor="#ffffff" stopOpacity=".06"/><stop offset="1" stopColor="#ffffff" stopOpacity=".8"/></linearGradient>
            <linearGradient id="pc-liquid" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ff716d"/><stop offset=".25" stopColor="#d92b35"/><stop offset="1" stopColor="#7e0c19"/></linearGradient>
          </defs>
          <g clipPath="url(#pc-vessel-clip)">
            <g className="pc-fill-liquid">
              <path d="M0 14 Q20 4 40 14 T80 14 T120 14 V160 H0 Z" fill="url(#pc-liquid)"/>
              <path d="M0 14 Q20 4 40 14 T80 14 T120 14" fill="none" stroke="#ffb2a8" strokeWidth="2" opacity=".9"/>
              <circle cx="37" cy="55" r="3" fill="#ffd3c9" opacity=".8"/><circle cx="79" cy="84" r="2" fill="#ffd3c9" opacity=".65"/><circle cx="57" cy="35" r="1.7" fill="#fff" opacity=".8"/>
            </g>
          </g>
          <path d="M43 10 H77 V25 C77 34 88 43 91 55 L103 124 C105 136 97 143 85 143 H35 C23 143 15 136 17 124 L29 55 C32 43 43 34 43 25 Z" fill="url(#pc-glass)" stroke="#ffffff" strokeWidth="2.5"/>
          <path d="M45 14 V26 C45 40 34 47 32 61 L21 124 C20 132 25 137 35 137 H39" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85"/>
          <path d="M75 15 V26 C75 39 86 48 88 60 L99 124 C100 132 95 137 85 137" fill="none" stroke="#fff" strokeWidth="1.4" opacity=".45"/>
          <path d="M48 7 H72" stroke="#fff" strokeWidth="3" strokeLinecap="round"/>
        </svg>
        <span className="pc-fill-wordmark">POSTCIRCUIT</span>
        <span className="pc-fill-caption">FILLING THE CHANNEL</span>
      </div>
    </div>
  );
}
