import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SAAS_URL,
  api,
  isTmateCloudConnection,
  normalizeBase,
  normalizeGrafanaBase,
  resolveSaasBase,
} from './api.ts';
import {
  CloudMapUnavailableError,
  LEGACY_CLOUD_MAP_UNAVAILABLE,
} from './map-i18n.ts';

void test('Cloud map 503 recognizes the established map-disabled response and preserves other errors', async (t) => {
  const response = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: LEGACY_CLOUD_MAP_UNAVAILABLE }, { status: 503 }),
  );
  const connection = {
    mode: 'saas',
    base: DEFAULT_SAAS_URL,
    key: 'test',
    session: 1,
  } as const;
  const path = '/cars/1/drives/2/map?focus=route&zoom=0';
  await assert.rejects(api(connection, path), CloudMapUnavailableError);
  response.mock.mockImplementationOnce(async () =>
    Response.json({ error: 'Upstream map temporarily down' }, { status: 503 }),
  );
  await assert.rejects(api(connection, path), {
    message: 'Upstream map temporarily down',
  });
});

void test('browser LAN HTTP must match the current private origin; native HTTP exceptions are opt-in', () => {
  const lan = 'http://192.168.50.20:8787';
  assert.equal(normalizeBase(`${lan}/`, lan), lan);
  assert.equal(
    normalizeBase('http://10.0.0.2', 'http://10.0.0.2'),
    'http://10.0.0.2',
  );
  assert.equal(
    normalizeBase('http://172.16.0.2', 'http://172.16.0.2'),
    'http://172.16.0.2',
  );
  assert.throws(() => normalizeBase(lan, 'https://car.example.com'));
  assert.throws(() => normalizeBase(lan, 'capacitor://localhost'));
  assert.throws(() => normalizeBase(lan, 'https://localhost'));
  assert.throws(() => normalizeBase(lan, 'http://192.168.1.11:8787'));
  assert.throws(() => normalizeBase(lan, 'http://192.168.50.20:3000'));
  assert.throws(() => normalizeBase('http://172.32.0.2', 'http://172.32.0.2'));
  assert.throws(() =>
    normalizeBase('http://example.com', 'http://example.com'),
  );
  assert.equal(
    normalizeBase('https://car.example.com/'),
    'https://car.example.com',
  );
  assert.equal(normalizeBase('http://127.0.0.1:8787'), 'http://127.0.0.1:8787');
  assert.throws(() => normalizeBase('https://user:secret@car.example.com'));
  assert.throws(() => normalizeBase('https://car.example.com/?key=secret'));
  assert.throws(() => normalizeBase('https://car.example.com/#key'));
});

void test('normalizeGrafanaBase supports reverse-proxy subpaths while enforcing URL security', () => {
  assert.equal(
    normalizeGrafanaBase('https://nas.example.com/grafana///'),
    'https://nas.example.com/grafana',
  );
  assert.equal(
    normalizeGrafanaBase('http://127.0.0.1:3000/'),
    'http://127.0.0.1:3000',
  );
  assert.equal(
    normalizeGrafanaBase(
      'http://192.168.50.20:3000/grafana',
      'https://localhost',
      true,
      'http://192.168.50.20:3000',
    ),
    'http://192.168.50.20:3000/grafana',
  );
  assert.throws(() =>
    normalizeGrafanaBase('https://admin:pass@grafana.example.com'),
  );
  assert.throws(() =>
    normalizeGrafanaBase('https://grafana.example.com/?orgId=1'),
  );
  assert.throws(() =>
    normalizeGrafanaBase('http://grafana.example.com', 'https://localhost'),
  );
});

void test('isTmateCloudConnection matches tmate.cloud and subdomains while excluding Grafana and lookalikes', () => {
  assert.equal(isTmateCloudConnection(null), false);
  assert.equal(
    isTmateCloudConnection({
      mode: 'saas',
      base: 'https://tmate.cloud',
      key: 'tok',
      session: 1,
    }),
    true,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'saas',
      base: 'https://api.tmate.cloud',
      key: 'tok',
      session: 1,
    }),
    true,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'server',
      base: 'https://TMATE.CLOUD',
      key: 'tok',
      session: 1,
    }),
    true,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'grafana',
      base: 'https://tmate.cloud',
      key: '',
      session: 1,
    }),
    false,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'saas',
      base: 'https://fake-tmate.cloud',
      key: 'tok',
      session: 1,
    }),
    false,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'server',
      base: 'https://nas.example.com',
      key: 'tok',
      session: 1,
    }),
    false,
  );
  assert.equal(
    isTmateCloudConnection({
      mode: 'saas',
      base: 'not-a-valid-url',
      key: 'tok',
      session: 1,
    }),
    false,
  );
});

void test('resolveSaasBase defaults to https://tmate.cloud when omitted or blank', () => {
  assert.equal(resolveSaasBase(''), DEFAULT_SAAS_URL);
  assert.equal(resolveSaasBase('   '), DEFAULT_SAAS_URL);
  assert.equal(resolveSaasBase(undefined), DEFAULT_SAAS_URL);
  assert.equal(resolveSaasBase('', ''), DEFAULT_SAAS_URL);
  assert.equal(
    resolveSaasBase('https://cloud.example.com/'),
    'https://cloud.example.com',
  );
  assert.throws(() => resolveSaasBase('http://insecure.example.com'));
});
