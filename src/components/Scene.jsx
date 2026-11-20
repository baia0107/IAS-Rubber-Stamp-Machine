import React, { useMemo } from 'react';

// Procedurally generated, fictional "satellite / surveillance" imagery. No real places.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const W = 800;
const H = 500;

export default function Scene({ scene, zone, label, night }) {
  const data = useMemo(() => {
    const r = rng(scene.seed * 7919 + 13);
    const a = 150 + r() * 120;
    const b = 40 + r() * 50;
    const f = 0.006 + r() * 0.004;
    const roadY = (x) => a + 90 + Math.sin(x * f + scene.seed) * b + x * 0.12;
    const road = [];
    for (let x = -10; x <= W + 10; x += 20) road.push(`${x},${roadY(x).toFixed(1)}`);

    const buildings = Array.from({ length: scene.buildings }, () => ({
      x: 60 + r() * (W - 220),
      y: 40 + r() * (H - 160),
      w: 36 + r() * 60,
      h: 24 + r() * 40,
    }));
    const vehicles = Array.from({ length: scene.vehicles }, (_, i) => {
      const x = scene.vehicles > 3 ? 120 + i * 48 + r() * 12 : 160 + r() * 460;
      return { x, y: roadY(x) + (r() - 0.5) * 6, w: 14, h: 7 };
    });
    const people = Array.from({ length: scene.people }, () => ({
      x: 470 + r() * 120,
      y: 190 + r() * 90,
    }));
    const pulses = Array.from({ length: scene.pulses || 0 }, (_, i) => ({
      x: 520 + i * 18,
      y: 130 - i * 6,
    }));
    const focus = {
      x: scene.vehicles > 3 ? 100 : 240 + r() * 220,
      y: 140 + r() * 80,
      w: scene.vehicles > 3 ? 360 : 200,
      h: 130,
    };
    return { road, buildings, vehicles, people, pulses, focus };
  }, [scene]);

  const id = `sc${scene.seed}`;
  const terrain = night ? '#0a1220' : '#0c1c22';

  return (
    <svg className="scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>
      <defs>
        <filter id={`${id}-n`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.016" numOctaves="4" seed={scene.seed} />
          <feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.42  0 0 0 0 0.45  0 0 0 0.9 -0.15" />
        </filter>
        <filter id={`${id}-g`} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <pattern id={`${id}-l`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="1" fill="#000" opacity="0.22" />
        </pattern>
        <radialGradient id={`${id}-v`} cx="50%" cy="50%" r="75%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
        </radialGradient>
      </defs>

      <rect width={W} height={H} fill={terrain} />
      <rect width={W} height={H} filter={`url(#${id}-n)`} opacity={night ? 0.45 : 0.8} />

      {/* grid */}
      <g stroke="#7aa2c8" strokeOpacity="0.1" strokeWidth="1">
        {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={(i + 1) * 80} y1="0" x2={(i + 1) * 80} y2={H} />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1="0" y1={(i + 1) * 83} x2={W} y2={(i + 1) * 83} />)}
      </g>

      {scene.road && (
        <>
          <polyline points={data.road.join(' ')} fill="none" stroke="#05090d" strokeWidth="12" strokeLinejoin="round" />
          <polyline points={data.road.join(' ')} fill="none" stroke="#9db4c4" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="10 12" />
        </>
      )}

      {data.buildings.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#0a1218" stroke="#8aa4b8" strokeOpacity="0.5" />
          <rect x={b.x + 4} y={b.y + 4} width={b.w - 8} height={b.h - 8} fill="none" stroke="#8aa4b8" strokeOpacity="0.2" />
          {night && i % 2 === 0 && <circle cx={b.x + b.w / 2} cy={b.y - 4} r="3" fill="#ffd27a" opacity="0.9" />}
        </g>
      ))}

      {data.pulses.map((p, i) => (
        <circle key={i} className="pulse" cx={p.x} cy={p.y} r={10 + i * 12} fill="none" stroke="#4cc9f0" strokeOpacity={0.5 - i * 0.12} style={{ animationDelay: `${i * 0.5}s` }} />
      ))}

      {data.vehicles.map((v, i) => (
        <g key={i}>
          <rect x={v.x - 6} y={v.y - 6} width="26" height="19" fill="#ffb86b" opacity="0.28" filter={`url(#${id}-g)`} />
          <rect x={v.x} y={v.y} width={v.w} height={v.h} rx="1.5" fill="#e8f1f6" opacity="0.92" />
        </g>
      ))}

      {data.people.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="1.8" fill="#dff1ff" opacity="0.85" />
      ))}

      {/* area of interest */}
      <g fill="none" stroke="#ff9f43" strokeOpacity="0.9" strokeWidth="1.5">
        <rect x={data.focus.x} y={data.focus.y} width={data.focus.w} height={data.focus.h} strokeDasharray="6 5" />
      </g>
      <text x={data.focus.x + 6} y={data.focus.y - 6} className="scene-t" fill="#ff9f43">AOI · {zone}</text>

      <rect width={W} height={H} fill={`url(#${id}-l)`} />
      <rect width={W} height={H} fill={`url(#${id}-v)`} />

      {/* HUD */}
      <g className="scene-t" fill="#b9cde0" opacity="0.85">
        <text x="14" y="24">SAT-{String(scene.seed).padStart(3, '0')} · SIMULATED</text>
        <text x="14" y={H - 14}>{night ? 'IR / LOW LIGHT' : 'EO / VISIBLE'}</text>
        <text x={W - 14} y={H - 14} textAnchor="end">ZONE {zone}</text>
      </g>
      <g stroke="#b9cde0" strokeOpacity="0.5" strokeWidth="1.5" fill="none">
        <path d="M10 40 V10 H40" /><path d={`M${W - 40} 10 H${W - 10} V40`} />
        <path d={`M10 ${H - 40} V${H - 10} H40`} /><path d={`M${W - 40} ${H - 10} H${W - 10} V${H - 40}`} />
      </g>
    </svg>
  );
}
