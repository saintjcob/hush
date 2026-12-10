import { ImageResponse } from 'next/og';

export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

// A 5x5 grid of dots that grow toward the centre, like the pad.
export function dotsIcon(px: number) {
  const n = 5, cell = px / n;
  return new ImageResponse(
    (
      <div style={{ width: px, height: px, background: '#0a0a0a', display: 'flex', flexWrap: 'wrap' }}>
        {Array.from({ length: n * n }, (_, i) => {
          const d = Math.hypot((i % n) - 2, Math.floor(i / n) - 2) / 2.83;
          const r = cell * (0.42 - 0.3 * d);
          return (
            <div key={i} style={{ width: cell, height: cell, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: r * 2, height: r * 2, borderRadius: r, background: `rgba(237,237,237,${1 - 0.7 * d})` }} />
            </div>
          );
        })}
      </div>
    ),
    { width: px, height: px },
  );
}

export default function Icon() {
  return dotsIcon(512);
}
