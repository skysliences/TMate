import assert from 'node:assert/strict';
import { test } from 'node:test';
import { english, translations } from './translations.ts';

const expectedMessages = [
  '统计',
  '每周报告',
  '周一',
  '深夜',
  '本周充电小计',
  '行程指标口径',
  '电费单价（{0} / kWh）',
  '关闭弹窗',
];

function placeholders(message: string): string[] {
  return [...message.matchAll(/\{(\d+)\}/g)].map((match) => match[1]).sort();
}

void test('localized report and settings messages exist and preserve interpolation parameters', () => {
  const locales = Object.entries(translations);
  assert.equal(locales.length, 14);
  for (const [locale, catalog] of locales) {
    assert.ok(catalog, locale);
    for (const key of expectedMessages) {
      assert.ok(catalog[key], `${locale}: ${key}`);
    }
    for (const [key, message] of Object.entries(catalog)) {
      assert.ok(message && english[key], `${locale}: ${key}`);
      assert.deepEqual(placeholders(message), placeholders(key), `${locale}: ${key}`);
    }
  }
});
