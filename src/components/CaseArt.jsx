import React from 'react';

// Abstract illustrated placeholders for the context cards (used when a case has no `image`).
// Replace by setting `image` in src/content.js to a photo you have the rights to use.
const PALETTES = {
  gaza: ['#3a1d12', '#ff9f43', '#ffd27a'],
  ukraine: ['#0f2a3d', '#4cc9f0', '#ffd23f'],
  world: ['#1c1740', '#a78bfa', '#4cc9f0'],
};

export default function CaseArt({ kind }) {
  const [bg, c1, c2] = PALETTES[kind] || PALETTES.world;
  const pts =
    kind === 'gaza'
      ? [[40, 110], [90, 60], [150, 95], [210, 50], [260, 100], [300, 60]]
      : kind === 'ukraine'
        ? [[30, 50], [100, 90], [160, 40], [220, 85], [270, 45], [310, 100]]
        : [[40, 60], [110, 100], [140, 50], [200, 100], [250, 55], [300, 90]];
  return (
    <svg viewBox="0 0 340 150" preserveAspectRatio="xMidYMid slice" className="case-art" aria-hidden="true">
      <defs>
        <linearGradient id={`g-${kind}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg} />
          <stop offset="1" stopColor="#070b14" />
        </linearGradient>
      </defs>
      <rect width="340" height="150" fill={`url(#g-${kind})`} />
      <g stroke={c1} strokeOpacity="0.12">
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 40} y1="0" x2={i * 40} y2="150" />)}
        {Array.from({ length: 4 }, (_, i) => <line key={i} x1="0" y1={i * 40} x2="340" y2={i * 40} />)}
      </g>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={c1} strokeOpacity="0.7" strokeWidth="1.5" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="9" fill={i % 2 ? c2 : c1} opacity="0.18" />
          <circle cx={x} cy={y} r="3.5" fill={i % 2 ? c2 : c1} />
        </g>
      ))}
    </svg>
  );
}
