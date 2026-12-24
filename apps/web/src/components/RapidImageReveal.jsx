import { useEffect, useState } from 'react';
import './RapidImageReveal.css';

// Ten free-to-use Unsplash images create a fast editorial image sequence.
// The hero is already rendered underneath, so the reveal never blocks the app.
const frames = [
  {
    src: 'https://images.unsplash.com/photo-1542810444-917440958506?auto=format&fit=crop&w=1800&q=72',
    alt: 'Deep maroon sandstone canyon with warm light',
    label: 'SOURCE',
  },
  {
    src: 'https://images.unsplash.com/photo-1643557763588-da65ca5e33a8?auto=format&fit=crop&w=1800&q=72',
    alt: 'Dark flowing earth-toned abstract texture',
    label: 'TEXTURE',
  },
  {
    src: 'https://images.unsplash.com/photo-1661058498972-2bf3329850ef?auto=format&fit=crop&w=1800&q=72',
    alt: 'Sculptural desert dunes in amber light',
    label: 'MOMENT',
  },
  {
    src: 'https://images.unsplash.com/photo-1729097588858-276b55642ef1?auto=format&fit=crop&w=1800&q=72',
    alt: 'Layered sandstone formations illuminated from above',
    label: 'FORM',
  },
  {
    src: 'https://images.unsplash.com/photo-1770400644100-197cd46e1af7?auto=format&fit=crop&w=1800&q=72',
    alt: 'Geometric city architecture glowing at sunset',
    label: 'DESTINATION',
  },
  {
    src: 'https://images.unsplash.com/photo-1599844945903-fb8edafeef3f?auto=format&fit=crop&w=1800&q=72',
    alt: 'Urban canyon between dark buildings at dusk',
    label: 'PERSPECTIVE',
  },
  {
    src: 'https://images.unsplash.com/photo-1705282016237-1f1fffa18382?auto=format&fit=crop&w=1800&q=72',
    alt: 'Close-up of wind-shaped sand ridges at sunset',
    label: 'DETAIL',
  },
  {
    src: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1800&q=72',
    alt: 'Sculptural modern architecture',
    label: 'STRUCTURE',
  },
  {
    src: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1800&q=72',
    alt: 'Minimal contemporary architecture in natural light',
    label: 'ADAPT',
  },
  {
    src: 'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1800&q=72',
    alt: 'Architectural geometry and light',
    label: 'RELEASE',
  },
];

export default function RapidImageReveal() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(false);
      return undefined;
    }

    const mobile = window.matchMedia('(max-width: 760px)').matches;
    const timeout = window.setTimeout(() => setVisible(false), mobile ? 1510 : 1740);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="pc-rir" aria-hidden="true">
      {frames.map((frame, index) => (
        <div
          className={`pc-rir-layer${index === frames.length - 1 ? ' pc-rir-layer--final' : ''}`}
          key={frame.src}
          style={{ '--rir-delay': `${index * 78}ms`, '--rir-index': index }}
        >
          <img
            className="pc-rir-image"
            src={frame.src}
            alt=""
            loading="eager"
            decoding="async"
            draggable="false"
          />
          <span className="pc-rir-index">
            {String(index + 1).padStart(2, '0')} / {frame.label}
          </span>
          {index === frames.length - 1 && (
            <span className="pc-rir-word">Made to<br /><em>move.</em></span>
          )}
          <span className="pc-rir-foot">ONE SOURCE · EVERY DESTINATION</span>
        </div>
      ))}
    </div>
  );
}
