import SpotlightCard from './react-bits/SpotlightCard.jsx';

// One reason to book with an advisor, lit by a soft champagne spotlight that follows the pointer.
export default function Spotlight({ title, text }) {
  return (
    <SpotlightCard
      className="reason"
      theme="dark"
      spotlightColor="#D6C29E"
      intensity={0.22}
      spotlightSize={280}
      borderGlow={0.7}
      grain={0.15}
      style={{
        '--spotlight-card-surface': '#102A4C',
        '--spotlight-card-border': 'rgba(214, 194, 158, 0.22)',
        '--spotlight-card-shadow': '0 24px 48px -28px rgba(0, 0, 0, 0.7)',
      }}
    >
      <h3>{title}</h3>
      <p>{text}</p>
    </SpotlightCard>
  );
}
