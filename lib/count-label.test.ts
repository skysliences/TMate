import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCount } from './count-label.ts';

void test('charge and trip counts use the selected language and plural category', () => {
  assert.equal(formatCount('charges', 1, 'en-US'), '1 charging session');
  assert.equal(formatCount('charges', 0, 'en-US'), '0 charging sessions');
  assert.equal(formatCount('trips', 1, 'pl-PL'), '1 przejazd');
  assert.equal(formatCount('trips', 2, 'pl-PL'), '2 przejazdy');
  assert.equal(formatCount('trips', 5, 'pl-PL'), '5 przejazdów');
  assert.equal(formatCount('charges', 1_024, 'de-DE'), '1.024 Ladevorgänge');
  assert.equal(formatCount('trips', 1, 'ja-JP'), '走行 1 件');
});
