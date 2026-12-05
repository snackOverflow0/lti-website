import { useState } from 'react';
import CurvedLoop from './react-bits/CurvedLoop.jsx';

// The ports of our river voyages, drifting along a wave like the river itself.
// It moves on its own, so it gets a visible pause button (WCAG 2.2.2) and stops for reduced motion.
export default function PortsRibbon({ ports = [], color = '#EAEFF4' }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="ribbon__inner">
      <CurvedLoop
        marqueeText={ports.join(' ✦ ')}
        separator={'✦'}
        separatorColor="#C9A24A"
        shape="wave"
        curveAmount={90}
        fontSize={40}
        fontWeight={300}
        speed={paused ? 0 : 0.7}
        edgeFade={0.6}
        className="ribbon__text"
        color={color}
        interactive
      />
      <button type="button" className="ribbon__pause" onClick={() => setPaused((p) => !p)}>
        {paused ? 'Play' : 'Pause'}
        <span className="sr"> the moving list of ports</span>
      </button>
    </div>
  );
}
