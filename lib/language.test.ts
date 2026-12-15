import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateLabel, dateTimeRangeLabel, timeLabel } from './data.ts';
import { preferredFormatLocale, resolveLanguage } from './language.ts';

void test('keeps the regional format of the first supported system locale', () => {
  const locale = preferredFormatLocale(['ru-RU', 'EN-gb', 'ja-JP']);
  assert.equal(locale, 'en-GB');
  assert.equal(resolveLanguage(locale), 'en-US');
  assert.equal(dateLabel('2026-09-06T08:15:00Z', true, locale), '06/09, 16:15');
  assert.equal(preferredFormatLocale(['en--GB', 'es-ES']), 'es-ES');
  assert.equal(preferredFormatLocale(['ru-RU']), 'en-US');
});

void test('matches explicit Chinese scripts before regional defaults', () => {
  assert.equal(resolveLanguage('zh-Hans-HK'), 'zh-CN');
  assert.equal(resolveLanguage('zh-Hant-CN'), 'zh-TW');
  assert.equal(resolveLanguage('zh-HK'), 'zh-TW');
});

void test('missing or malformed timestamps render as missing across formats', () => {
  assert.equal(dateLabel('', true, 'ja-JP'), '—');
  assert.equal(timeLabel('not-a-date', 'de-DE'), '—');
  assert.equal(dateTimeRangeLabel('', 20, 'en-GB'), '—');
});
