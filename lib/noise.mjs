// Noise engine: three looped noise colours, crossfaded by x, low-passed by y.

export const mix = (x) => [Math.max(0, 1 - 2 * x), 1 - Math.abs(2 * x - 1), Math.max(0, 2 * x - 1)].map(Math.sqrt);
export const cutoff = (y) => 150 * Math.pow(120, 1 - y); // top 18 kHz → bottom 150 Hz
export const tone = ({ x, y }) =>
  (x < 0.33 ? 'White' : x < 0.66 ? 'Pink' : 'Brown') + ' · ' + (y < 0.33 ? 'bright' : y < 0.66 ? 'soft' : 'muffled');

function fillNoise(W, P, B) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < W.length; i++) {
    const r = Math.random() * 2 - 1;
    W[i] = r * 0.3;
    // Paul Kellet's pink filter
    b0 = .99886 * b0 + r * .0555179; b1 = .99332 * b1 + r * .0750759; b2 = .969 * b2 + r * .153852;
    b3 = .8665 * b3 + r * .3104856; b4 = .55 * b4 + r * .5329522; b5 = -.7616 * b5 - r * .016898;
    P[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * .5362) * .09; b6 = r * .115926;
    br = (br + .02 * r) / 1.02; B[i] = br * 3.2;
  }
}

// Crossfade the tail into the head so the loop has no click; the loop must end before the tail.
export function seamless(D, fade) {
  const len = D.length;
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    D[i] = D[i] * Math.sqrt(t) + D[len - fade + i] * Math.sqrt(1 - t);
  }
}

export function createEngine() {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  // Safari 16.4+: play through the silent switch and keep going when locked.
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const sr = ac.sampleRate, len = sr * 20, fade = sr / 2;
  const bufs = [0, 1, 2].map(() => ac.createBuffer(2, len, sr));
  for (let c = 0; c < 2; c++) {
    const [W, P, B] = bufs.map((b) => b.getChannelData(c));
    fillNoise(W, P, B);
    for (const D of [W, P, B]) seamless(D, fade);
  }
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.5;
  const master = ac.createGain(); master.gain.value = 0;
  const fadeOut = ac.createGain();
  filter.connect(master).connect(fadeOut).connect(ac.destination);
  const gains = bufs.map((buf) => {
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = (len - fade) / sr;
    const g = ac.createGain(); src.connect(g).connect(filter); src.start();
    return g;
  });

  return {
    ac,
    set({ x, y, vol, playing }) {
      const t = ac.currentTime;
      mix(x).forEach((v, i) => gains[i].gain.setTargetAtTime(v, t, 0.05));
      filter.frequency.setTargetAtTime(cutoff(y), t, 0.05);
      master.gain.setTargetAtTime(playing ? vol * vol : 0, t, playing ? 0.4 : 0.15);
    },
    // Fade runs as audio-thread automation so it still happens if iOS throttles timers while locked.
    scheduleFade(secs) {
      const t = ac.currentTime;
      fadeOut.gain.cancelScheduledValues(t);
      fadeOut.gain.setValueAtTime(1, t);
      if (!secs) return;
      const fade = Math.min(300, secs / 3); // last 5 min, or a third of short timers
      fadeOut.gain.setValueAtTime(1, t + secs - fade);
      fadeOut.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    },
  };
}
