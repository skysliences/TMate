import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harmonyRoute } from './harmony-map.ts';

void test('Harmony route rejects bad positions, limits payload and keeps both ends without telemetry', () => {
  const records = Array.from({ length: 5000 }, (_, i) => ({
    latitude: 31 + i / 10000,
    longitude: 121,
    speed: 4,
    battery: 74,
  }));
  const result = harmonyRoute([
    null,
    ...records,
    { latitude: 91, longitude: 121 },
  ]);
  assert.equal(result.length, 2048);
  assert.deepEqual(result[0], { latitude: 31, longitude: 121 });
  assert.deepEqual(result.at(-1), {
    latitude: records[4999].latitude,
    longitude: 121,
  });
  assert.deepEqual(harmonyRoute([]), []);
  assert.deepEqual(harmonyRoute([records[0]]), [result[0]]);
});
