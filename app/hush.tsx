'use client';

import { useEffect, useRef, useState } from 'react';
import { createEngine, tone } from '@/lib/noise.mjs';
import { LOOKS, LOOK_NAMES, DRAWS_THUMB } from '@/lib/looks.mjs';

type Look = keyof typeof LOOKS;
type Mix = { x: number; y: number; vol: number };
type Preset = Mix & { name: string };
type State = Mix & { timer: number; look: Look; preset?: string };

const S_KEY = 'hush.state', P_KEY = 'hush.presets';
const TIMERS = [0, 30, 60, 120, 240];
const timerLabel = (m: number) => (m === 0 ? 'Off' : m < 60 ? `${m}m` : `${m / 60}h`);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };

export default function Hush() {
  const [s, setS] = useState<State>({ x: 0.7, y: 0.65, vol: 0.6, timer: 0, look: 'dots' });
  const [presets, setPresets] = useState<Preset[]>([]);
  const [playing, setPlaying] = useState(false);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [ready, setReady] = useState(false);
  const engine = useRef<ReturnType<typeof createEngine> | null>(null);
  const live = useRef({ ...s, playing, timerLeft: 0 });
  const memory = useRef<Record<string, any>>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);

  // Restore last sound and presets on open (localStorage only exists in the browser).
  useEffect(() => {
    const saved = read(S_KEY);
    if (saved) setS((d) => ({ ...d, ...saved, look: saved.look in LOOKS ? saved.look : 'dots' }));
    const p = read(P_KEY);
    if (Array.isArray(p)) setPresets(p);
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(S_KEY, JSON.stringify(s)); }, [s, ready]);
  useEffect(() => { if (ready) localStorage.setItem(P_KEY, JSON.stringify(presets)); }, [presets, ready]);

  useEffect(() => {
    live.current = { ...s, playing, timerLeft: live.current.timerLeft };
    engine.current?.set({ ...s, playing });
  }, [s, playing]);

  // Sleep timer: fade on the audio thread, then pause.
  useEffect(() => {
    engine.current?.scheduleFade(playing ? s.timer * 60 : 0);
    if (!playing || !s.timer) { setEndsAt(null); return; }
    const ms = s.timer * 60_000, end = new Date(Date.now() + ms);
    setEndsAt(end);
    const stop = setTimeout(() => setPlaying(false), ms);
    const tick = setInterval(() => { live.current.timerLeft = (end.getTime() - Date.now()) / ms; }, 1000);
    live.current.timerLeft = 1;
    return () => { clearTimeout(stop); clearInterval(tick); live.current.timerLeft = 0; };
  }, [playing, s.timer]);

  useEffect(() => {
    const ac = engine.current?.ac;
    if (!ac) return;
    if (playing) ac.resume();
    else { const t = setTimeout(() => ac.suspend(), 600); return () => clearTimeout(t); }
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }, [playing]);

  // Draw loop for the pad.
  useEffect(() => {
    let raf = 0;
    const frame = (ts: number) => {
      const c = canvas.current;
      if (c) {
        const dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth * dpr;
        if (c.width !== w) { c.width = c.height = w; }
        const g = c.getContext('2d')!;
        g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
        const st = live.current;
        LOOKS[st.look](g, w, w, ts, { x: st.x, y: st.y, playing: st.playing, timer: st.timerLeft }, (memory.current[st.look] ??= {}));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const update = (patch: Partial<State>, keepPreset = false) =>
    setS((p) => ({ ...p, ...patch, ...(keepPreset ? {} : { preset: undefined }) }));

  const togglePlay = () => {
    if (!engine.current) {
      engine.current = createEngine();
      engine.current.set({ ...s, playing: false });
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: 'Hush', artist: tone(s) });
        navigator.mediaSession.setActionHandler('play', () => setPlaying(true));
        navigator.mediaSession.setActionHandler('pause', () => setPlaying(false));
      }
    }
    setPlaying((p) => !p);
  };

  const fromPointer = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect();
    const p = { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
    update(p);
    return p;
  };

  const savePreset = () => {
    const name = prompt('Preset name', `Sleep ${presets.length + 1}`)?.trim();
    if (!name) return;
    setPresets((ps) => ps.filter((p) => p.name !== name).concat({ name, x: s.x, y: s.y, vol: s.vol }));
    update({ preset: name }, true);
  };

  return (
    <main className="app">
      <header className="row between">
        <h1>hush</h1>
        <span className="muted">{s.preset ? `${s.preset} · ` : ''}{tone(s)}</span>
      </header>

      <div className="seg" role="group" aria-label="Look">
        {(Object.keys(LOOKS) as Look[]).map((k) => (
          <button key={k} aria-pressed={s.look === k} onClick={() => update({ look: k }, true)}>{LOOK_NAMES[k]}</button>
        ))}
      </div>

      <div
        ref={pad}
        className="pad"
        tabIndex={0}
        role="slider"
        aria-label="Noise pad: left white, right brown, up bright, down muffled. Arrow keys move."
        aria-valuetext={tone(s)}
        onPointerDown={(e) => {
          pad.current!.setPointerCapture(e.pointerId);
          const p = fromPointer(e);
          memory.current.dots?.rp?.push({ ...p, t: performance.now() }); // ripple from the tap
        }}
        onPointerMove={(e) => { if (pad.current!.hasPointerCapture(e.pointerId)) fromPointer(e); }}
        onKeyDown={(e) => {
          const d = ({ ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] } as Record<string, number[]>)[e.key];
          if (d) { e.preventDefault(); update({ x: clamp(s.x + d[0]), y: clamp(s.y + d[1]) }); }
        }}
      >
        <canvas ref={canvas} />
        <span className="axis top">bright</span>
        <span className="axis bottom">muffled</span>
        <span className="axis left">white</span>
        <span className="axis right">brown</span>
        {!DRAWS_THUMB[s.look as keyof typeof DRAWS_THUMB] && (
          <div className="thumb" style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, background: `hsl(0 0% ${Math.round(88 - s.y * 70)}%)` }} />
        )}
      </div>

      <div className="row">
        <label htmlFor="vol" className="muted label">Volume</label>
        <input id="vol" type="range" min={0} max={1} step={0.01} value={s.vol} onChange={(e) => update({ vol: +e.target.value }, true)} />
      </div>

      <div className="row">
        <span className="muted label">Timer</span>
        <div className="seg grow" role="group" aria-label="Sleep timer">
          {TIMERS.map((m) => (
            <button key={m} aria-pressed={s.timer === m} onClick={() => update({ timer: m }, true)}>{timerLabel(m)}</button>
          ))}
        </div>
      </div>
      <p className="muted ends" aria-live="polite">
        {endsAt ? `Fades out and stops at ${endsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ' '}
      </p>

      <div className="row">
        <button className="ghost" onClick={savePreset}>Save</button>
        <button className="play" onClick={togglePlay}>{playing ? 'Pause' : 'Play'}</button>
      </div>

      <div className="chips">
        {presets.length === 0 && <span className="muted">No presets yet. Find a sound he likes, then tap Save.</span>}
        {presets.map((p) => (
          <span key={p.name} className="preset" data-on={s.preset === p.name}>
            <button onClick={() => update({ x: p.x, y: p.y, vol: p.vol, preset: p.name }, true)}>{p.name}</button>
            <button
              className="x"
              aria-label={`Delete ${p.name}`}
              onClick={() => { if (confirm(`Delete "${p.name}"?`)) setPresets((ps) => ps.filter((q) => q.name !== p.name)); }}
            >×</button>
          </span>
        ))}
      </div>
    </main>
  );
}
