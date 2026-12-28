import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  harmonyCall,
  harmonyCredentials,
  harmonyRequest,
} from './harmony-bridge.ts';

void test('Harmony requests match replies by id, reject unsafe URLs and cancel pending work', async (t) => {
  const sent: Array<{
    id: number;
    action: string;
    requestId: number;
    body: string;
    authorization: string;
  }> = [];
  let secret = '';
  const host = {
    setTimeout,
    tmateHarmony: {
      send(raw: string) {
        sent.push(JSON.parse(raw));
      },
      credentials(op: string, value: string) {
        if (op === 'read') return secret;
        secret = value;
        return 'ok';
      },
    },
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: host,
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
  });
  const controller = new AbortController();
  const url = 'https://example.test/api/ds/query';
  for (const bad of [
    'http://localhost/api/cars',
    'https://a:b@example.test/api/cars',
    url + '#secret',
  ]) {
    assert.throws(
      () => harmonyRequest({ url: bad }, controller.signal),
      /HTTPS/,
    );
  }
  assert.equal(sent.length, 0);
  const request = harmonyRequest(
    {
      url,
      method: 'POST',
      headers: { Authorization: 'Bearer demo' },
      data: { queries: [] },
    },
    controller.signal,
  );
  const approval = harmonyCall<boolean>('vehicle', { language: 'zh-TW' });
  assert.equal(sent[0].body, '{"queries":[]}');
  assert.equal(sent[0].authorization, 'Bearer demo');
  window.tmateReply?.(sent[1].id, true, 'false');
  assert.equal(await approval, false);
  const data = JSON.stringify({ name: '"中文"\n\\' });
  window.tmateReply?.(sent[0].id, true, JSON.stringify({ status: 200, data }));
  assert.equal((await request).data, data);
  const cancelled = harmonyRequest({ url }, controller.signal);
  controller.abort();
  await assert.rejects(cancelled, /Cancelled/);
  assert.equal(sent[3].action, 'cancel');
  assert.equal(sent[3].requestId, sent[2].id);
  assert.equal(harmonyCredentials('write', 'demo'), 'ok');
  assert.equal(harmonyCredentials('read'), 'demo');
  harmonyCredentials('remove');
  assert.equal(harmonyCredentials('read'), '');
  Reflect.deleteProperty(host, 'tmateHarmony');
  await assert.rejects(harmonyCall('vehicle', {}), /unavailable/);
});
