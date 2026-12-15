import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatCurrency,
  formatPercent,
  formatPercentParts,
} from './locale-number.ts';

void test('currency amounts follow locale placement with explicit currency codes', () => {
  assert.equal(formatCurrency(12.3, 'EUR', 'fr-FR'), '12,30\u00a0€');
  assert.equal(formatCurrency(0, 'EUR', 'de-DE'), '0,00\u00a0€');
  assert.equal(formatCurrency(12.3, 'USD', 'en-US'), '$12.30');
  assert.equal(
    formatCurrency(0.1234, 'EUR', 'de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    }),
    '0,1234\u00a0€',
  );
  assert.equal(formatCurrency(null, 'EUR', 'de-DE'), '—');
});

void test('legacy ambiguous and custom currency labels retain their original meaning', () => {
  assert.equal(formatCurrency(12.3, '¥', 'fr-FR'), '12,30\u00a0¥');
  assert.equal(formatCurrency(12.3, '$', 'fr-FR'), '12,30\u00a0$');
  assert.equal(formatCurrency(-12.3, 'TOKENS', 'de-DE'), '-12,30\u00a0TOKENS');
});

void test('localized percentages preserve sign, symbol position and spacing', () => {
  assert.equal(formatPercent(12.3, 'tr-TR', 1, 'always'), '+%12,3');
  assert.equal(formatPercent(12.3, 'fr-FR', 1), '12,3\u00a0%');
  assert.equal(formatPercent(12.3, 'de-DE', 1), '12,3\u00a0%');
  assert.equal(formatPercent(null, 'tr-TR'), '—');
  assert.deepEqual(formatPercentParts(80, 'tr-TR'), [
    { type: 'percentSign', value: '%' },
    { type: 'integer', value: '80' },
  ]);
});
