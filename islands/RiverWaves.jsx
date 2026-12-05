import Waves from './react-bits/Waves.jsx';

// Decorative current lines behind the inquiry band; they part around the pointer like water.
export default function RiverWaves() {
  return (
    <Waves
      lineColor="rgba(159, 179, 200, 0.28)"
      accentColor="rgba(214, 194, 158, 0.55)"
      rotation={90}
      spacing={16}
      amplitude={26}
      speed={0.45}
      mouseRadius={160}
      fade={0.35}
      clickRipple={false}
    />
  );
}
