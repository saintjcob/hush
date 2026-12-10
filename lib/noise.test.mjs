import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mix, cutoff, tone, seamless } from './noise.mjs';

test('mix is equal-power and picks the right colour at the ends', () => {
  assert.deepEqual(mix(0), [1, 0, 0]);
  assert.deepEqual(mix(1), [0, 0, 1]);
  for (const x of [0.1, 0.25, 0.5, 0.8]) {
    const p = mix(x).reduce((a, v) => a + v * v, 0);
    assert.ok(Math.abs(p - 1) < 1e-9, `power at ${x} is ${p}`);
  }
});

test('cutoff spans 18 kHz to 150 Hz', () => {
  assert.equal(Math.round(cutoff(0)), 18000);
  assert.equal(Math.round(cutoff(1)), 150);
});

test('tone names the corners', () => {
  assert.equal(tone({ x: 0, y: 0 }), 'White · bright');
  assert.equal(tone({ x: 1, y: 1 }), 'Brown · muffled');
});

test('seamless makes the loop point continuous', () => {
  const len = 1000, fade = 100, D = Float32Array.from({ length: len }, (_, i) => i);
  seamless(D, fade);
  // after loopEnd (len - fade - 1) playback jumps to 0, which now holds the sample that followed it
  assert.equal(D[0], len - fade);
});
