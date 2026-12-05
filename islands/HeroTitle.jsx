import BlurText from './react-bits/BlurText.jsx';

// Hero headline: words blur into focus once, on load.
export default function HeroTitle({ text }) {
  return (
    <BlurText
      as="h1"
      text={text}
      className="hero-title"
      animateBy="words"
      direction="bottom"
      delay={90}
      stepDuration={0.45}
      blur={12}
      distance={24}
      trigger="load"
    />
  );
}
