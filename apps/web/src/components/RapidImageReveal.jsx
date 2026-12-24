import { useEffect, useState } from 'react';
import './RapidImageReveal.css';

// Ten individually selected Unsplash photographs. Every frame uses a different
// photo ID; the shared warm grade brings the sequence into one visual palette.
const frames = [
  {
    src: 'https://images.unsplash.com/photo-1793133812240-1c2b8e862760?auto=format&fit=crop&w=1600&q=70',
    alt: 'Terracotta modernist architecture with sculptural curved balconies',
    label: 'SOURCE',
  },
  {
    src: 'https://images.unsplash.com/photo-1791340325405-743f7406ea1f?auto=format&fit=crop&w=1600&q=70',
    alt: 'Weathered brick architecture with long golden-hour shadows',
    label: 'TEXTURE',
  },
  {
    src: 'https://images.unsplash.com/photo-1771347819287-887ce1024b5f?auto=format&fit=crop&w=1600&q=70',
    alt: 'Parisian cobblestone street and warm rose-toned buildings at sunset',
    label: 'MOMENT',
  },
  {
    src: 'https://images.unsplash.com/photo-1544717542-9122ac7aa9c7?auto=format&fit=crop&w=1600&q=70',
    alt: 'Low-angle photograph of a brown concrete building in warm light',
    label: 'FORM',
  },
  {
    src: 'https://images.unsplash.com/photo-1576762846960-c6f1dcffade1?auto=format&fit=crop&w=1600&q=70',
    alt: 'Historic Bordeaux facade photographed in golden-hour light',
    label: 'DESTINATION',
  },
  {
    src: 'https://images.unsplash.com/photo-1778172884832-78a5de5ec3d2?auto=format&fit=crop&w=1600&q=70',
    alt: 'Minimal modern interior with a chair and soft window light',
    label: 'PERSPECTIVE',
  },
  {
    src: 'https://images.unsplash.com/photo-1787737849978-617238206766?auto=format&fit=crop&w=1600&q=70',
    alt: 'Coastal cliff and calm ocean under a golden evening sky',
    label: 'HORIZON',
  },
  {
    src: 'https://images.unsplash.com/photo-1758797957534-e1242d8e11b9?auto=format&fit=crop&w=1600&q=70',
    alt: 'City skyline reflected across calm water at sunset',
    label: 'REFLECTION',
  },
  {
    src: 'https://images.unsplash.com/photo-1741567348603-0bef4612bea2?auto=format&fit=crop&w=1600&q=70',
    alt: 'White sand dunes and distant mountains in golden sunlight',
    label: 'DETAIL',
  },
  {
    src: 'https://images.unsplash.com/photo-1511198344868-422d61a50939?auto=format&fit=crop&w=1600&q=70',
    alt: 'Sculpted red-orange desert dunes photographed in warm sunlight',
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
    // Give every photograph room to land before the next one takes over.
    const stagger = mobile ? 320 : 420;
    const duration = mobile ? 1700 : 2100;
    const timeout = window.setTimeout(
      () => setVisible(false),
      (frames.length - 1) * stagger + duration + 220,
    );
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="pc-rir" aria-hidden="true">
      {frames.map((frame, index) => (
        <div
          className="pc-rir-layer"
          key={frame.src}
          style={{ '--rir-delay': `${index * (window.matchMedia('(max-width: 760px)').matches ? 320 : 420)}ms`, '--rir-index': index }}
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
