const badges = [
  { name: 'control-room', width: 353, height: 355, label: '24/7 Control Room Monitored — Live Geofencing & Rapid Response' },
  { name: 'git-insured', width: 181, height: 185, label: 'GIT Insured — Cargo Protection' },
  { name: 'sars-tax-compliant', width: 180, height: 183, label: 'SARS Tax Compliant — In Good Standing' },
];

export function FreightTrustBadges() {
  return (
    <ul className="freight-trust-badges" aria-label="Freight trust badges">
      {badges.map(({ name, width, height, label }) => (
        <li key={name}>
          <img src={`/assets/lope-trust-${name}.webp`} width={width} height={height} alt={label} loading="lazy" />
        </li>
      ))}
      <li className="freight-trust-bbbee">
        <img src="/assets/lope-bbbee-level-1.svg" width={160} height={104} alt="B-BBEE Level 1 Contributor" loading="lazy" />
      </li>
    </ul>
  );
}
