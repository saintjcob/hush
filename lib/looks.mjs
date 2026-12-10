// The pad's visuals. Each draws one frame: (g, W, H, ts, s, m) with s = {x, y, playing, timer 0..1}
// and m = this look's own memory between frames. Grayscale only.

const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };

function dots(g, W, H, ts, { x, y, playing }, m) {
  const n = 22, gap = W / n;
  m.d ??= new Float32Array(n * n).map(Math.random);
  m.rp ??= [];
  const k = playing ? 0.25 + 0.7 * x : 0.985, amp = playing ? 1 : 0.35, light = 1 - y * 0.6;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const idx = j * n + i, px = (i + 0.5) / n, py = (j + 0.5) / n;
    m.d[idx] = m.d[idx] * k + Math.random() * (1 - k);
    let near = 1 - Math.min(1, Math.hypot(px - x, py - y) * 1.6);
    for (const r of m.rp) {
      const age = (ts - r.t) / 1000;
      near += Math.max(0, 1 - Math.abs(Math.hypot(px - r.x, py - r.y) - age * 0.6) * 12) * Math.max(0, 1 - age);
    }
    const v = Math.min(1, m.d[idx] * amp * (0.45 + 0.55 * near));
    g.fillStyle = `rgba(255,255,255,${0.12 + 0.88 * v * light})`;
    dot(g, (i + 0.5) * gap, (j + 0.5) * gap, Math.max(1.2, v * gap * 0.42));
  }
  m.rp = m.rp.filter((r) => ts - r.t < 1600);
}

function orb(g, W, H, ts, { x, y, playing }, m) {
  m.pts ??= Array.from({ length: 1400 }, () => ({ a: Math.random() * 6.283, r: Math.pow(Math.random(), 0.6) }));
  const cx = W * (0.25 + 0.5 * x), cy = H * (0.25 + 0.5 * y);
  // ~6 s breath cycle, the pace of slow sleep breathing
  const breathe = 1 + (playing ? 0.07 : 0.02) * Math.sin(ts / 1000 * 6.283 / 6);
  const R = W * (0.2 + 0.08 * (1 - x)) * breathe, light = 1 - y * 0.55, jit = playing ? 4 + 22 * (1 - x) : 2;
  if (playing) for (let k = 0; k < 3; k++) {
    const ph = (ts / 3200 + k / 3) % 1, rr = R * (1.1 + ph * 1.6), n = Math.round(rr / 7);
    g.fillStyle = `rgba(255,255,255,${0.35 * (1 - ph) * light})`;
    for (let d = 0; d < n; d++) { const a = d / n * 6.283 + ts / 9000; g.fillRect(cx + Math.cos(a) * rr - 1.5, cy + Math.sin(a) * rr - 1.5, 3, 3); }
  }
  const spin = ts * 0.00004 * (0.3 + x);
  for (const p of m.pts) {
    const rr = p.r * R, a = p.a + spin * (1.2 - p.r);
    g.fillStyle = `rgba(255,255,255,${(1 - p.r * p.r) * 0.85 * light + 0.05})`;
    dot(g, cx + Math.cos(a) * rr + (Math.random() - 0.5) * jit, cy + Math.sin(a) * rr + (Math.random() - 0.5) * jit, 1.5 + (1 - p.r) * 3.5);
  }
}

function contours(g, W, H, ts, { x, y, playing }, m) {
  const dt = Math.min(50, ts - (m.last || ts)); m.last = ts;
  m.ph = (m.ph || 0) + dt / 1000 * (playing ? 0.35 + 0.6 * (1 - x) : 0.05);
  const lines = 24, step = W / 70, light = 1 - y * 0.55, amp = (playing ? 1 : 0.4) * (1.15 - y) * H * 0.09, rough = 1 - x;
  for (let j = 0; j < lines; j++) {
    const base = H * 0.12 + j * (H * 0.82 / (lines - 1)), near = Math.exp(-Math.pow(j / (lines - 1) - y, 2) * 8);
    g.fillStyle = `rgba(255,255,255,${(0.18 + 0.7 * near) * light})`;
    for (let px = 0; px <= W; px += step) {
      const u = px / W, bump = Math.exp(-Math.pow(u - x, 2) * 18) * near;
      const wave = Math.sin(u * 7 + m.ph + j * 0.6) * 0.5 + Math.sin(u * 13 - m.ph * 1.3 + j) * 0.3 * (0.3 + rough);
      const fizz = (Math.random() - 0.5) * rough * 0.5 * (playing ? 1 : 0.2);
      g.fillRect(px - 1.5, base - (Math.abs(wave) * 0.35 + 0.65 * bump * (1 + wave * 0.4) + fizz * bump) * amp - 1.5, 3, 3);
    }
  }
}

function sky(g, W, H, ts, { x, y, playing, timer }, m) {
  m.stars ??= Array.from({ length: 240 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, tw: 0.5 + Math.random() * 2 }));
  const dt = Math.min(50, ts - (m.last || ts)) / 1000; m.last = ts;
  const speed = playing ? 0.004 + 0.03 * (1 - x) : 0.002, light = 1 - y * 0.5, mx = W * (0.12 + 0.76 * x), my = H * (0.12 + 0.76 * y);
  for (const s of m.stars) {
    s.x -= speed * s.z * dt * 4; if (s.x < 0) { s.x += 1; s.y = Math.random(); }
    const px = s.x * W, py = s.y * H, glow = Math.max(0, 1 - Math.hypot(px - mx, py - my) / W * 2.2);
    const tw = 0.55 + 0.45 * Math.sin(ts / 1000 * s.tw * (playing ? 1 + 3 * (1 - x) : 0.3));
    g.fillStyle = `rgba(255,255,255,${s.z * tw * (0.25 + 0.75 * glow) * light})`;
    dot(g, px, py, (1 + s.z * 2.2) * (1 + y * 0.6));
  }
  // the moon is the thumb; its dotted ring shows how much sleep timer is left
  const R = W * 0.05 * (1 + (playing ? 0.04 * Math.sin(ts / 1000 * 1.05) : 0));
  g.fillStyle = `rgba(232,232,232,${0.35 + 0.6 * light})`; dot(g, mx, my, R);
  g.fillStyle = '#000'; dot(g, mx + R * 0.45, my - R * 0.25, R * 0.92);
  for (let i = 0; i < 24; i++) {
    const a = -1.5708 + i / 24 * 6.283;
    g.fillStyle = i < timer * 24 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.15)';
    dot(g, mx + Math.cos(a) * (R + W * 0.04), my + Math.sin(a) * (R + W * 0.04), W * 0.005);
  }
}

export const LOOKS = { dots, orb, contours, sky };
export const LOOK_NAMES = { dots: 'Dots', orb: 'Orb', contours: 'Lines', sky: 'Sky' };
// The looks with their own thumb drawn on the canvas don't need the round HTML thumb.
export const DRAWS_THUMB = { orb: true, sky: true };
