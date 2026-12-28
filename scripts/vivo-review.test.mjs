import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { reviewService } from './review-service.mjs';
import { api } from '../lib/api.ts';
import { saasLogin, saasLogout } from '../lib/saas.ts';
import { clearLegacyMapSettings } from '../lib/distribution.ts';
import { createServer } from 'vite';

void test('vivo removes old map settings and keeps language and connections', () => {
  const keys = new Set([
    'tmate-map-provider',
    'tmate-osm-style',
    'tmate-amap-key',
    'tmate-amap-regeo-v1',
    'tmate-language',
    'tmate-saas-url',
  ]);
  clearLegacyMapSettings({ removeItem: (k) => keys.delete(k) });
  assert.deepEqual([...keys], ['tmate-language', 'tmate-saas-url']);
});

void test(`vivo enforces the channel policy for hosted map requests`, async (t) => {
  const app = await createServer({
    root: process.cwd(),
    configFile: false,
    appType: 'custom',
    define: {
      __TMATE_NATIVE_BUILD__: '14',
      __TMATE_DISTRIBUTION__: JSON.stringify('vivo'),
    },
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => app.close());
  const { api: channelApi } = await app.ssrLoadModule('/lib/api.ts');
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}),
  );
  for (const mode of ['saas', 'server', 'grafana']) {
    const connection = {
      mode,
      base: 'https://tmate.cloud',
      key: '',
      session: 1,
    };
    for (const path of [
      '/cars/1/drives/2/map?focus=route',
      '/cars/1/drives/2/map',
      '/cars/1/drives/2/map/',
    ]) {
      await assert.rejects(channelApi(connection, path), /数据服务暂时不可用/);
    }
  }
  assert.equal(request.mock.callCount(), 0);
});

void test('vivo local policy has 16 complete translations without other channels or tile providers', () => {
  const dir = 'android/app/src/vivo/';
  const policies = [
    dir + 'PRIVACY.md',
    ...readdirSync(dir + 'assets/privacy')
      .filter((x) => x.endsWith('.txt'))
      .map((x) => dir + 'assets/privacy/' + x),
  ];
  assert.equal(policies.length, 16);
  for (const path of policies) {
    const text = readFileSync(path, 'utf8');
    assert.equal(text.trim().split(/\r?\n\r?\n/).length, 28, path);
    for (const word of [
      'vivo',
      '贵州不够科技有限公司',
      'chinabugotech@gmail.com',
      'Grafana',
      'TMate Cloud',
    ])
      assert.ok(text.includes(word), path + ' ' + word);
    assert.doesNotMatch(
      text,
      /Xiaomi|小米|Google Play|openstreetmap|cartocdn|不展示地图|no basemaps/i,
    );
    assert.match(text, /restapi\.amap\.com/, path);
  }
});

void test('synthetic account covers both cars, history, curves and logout using the real clients', async (t) => {
  const secret = () => randomBytes(24).toString('hex');
  const credentials = {
    account: 'review@example.invalid',
    password: secret(),
    readKey: secret(),
  };
  const app = reviewService(credentials);
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => app.close());
  const base = 'http://127.0.0.1:' + app.address().port;
  const { accessToken } = await saasLogin({ ...credentials, base });
  for (const mode of ['saas', 'server']) {
    const connection = {
      mode,
      base,
      session: 1,
      key: mode === 'saas' ? accessToken : credentials.readKey,
    };
    const get = (path) => api(connection, path);
    const { cars } = await get('/cars');
    assert.equal(cars.length, 2);
    for (const { id } of cars) {
      const path = '/cars/' + id;
      const data = await get(path + '/dashboard?days=30');
      assert.ok(
        data.battery.length && data.drives.length && data.charges.length,
      );
      const history = await get(path + '/drives?days=90&offset=0&limit=30');
      assert.ok(history.hasMore && history.nextOffset === 30);
      const drive = path + '/drives/' + history.items[0].id;
      assert.ok((await get(drive + '/track')).points.length);
      assert.ok((await get(drive + '/detail')).battery.series.battery.length);
      const charges = await get(path + '/charges?days=30&offset=0&limit=30');
      assert.ok(
        (await get(path + '/charges/' + charges.items[0].id + '/curve')).points
          .length,
      );
      assert.equal(
        (
          await fetch(base + '/api' + drive + '/map', {
            headers: { Authorization: 'Bearer ' + connection.key },
          })
        ).status,
        404,
      );
    }
  }
  await saasLogout(base, accessToken);
  assert.equal(
    (
      await fetch(base + '/api/cars', {
        headers: { Authorization: 'Bearer ' + accessToken },
      })
    ).status,
    401,
  );
});

void test(`vivo enforces its trip map policy for every connection, even with old preferences`, async (t) => {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { QueryClient, QueryClientProvider } =
    await import('@tanstack/react-query');
  const { default: react } = await import('@vitejs/plugin-react');
  const app = await createServer({
    root: process.cwd(),
    configFile: false,
    appType: 'custom',
    plugins: [react()],
    resolve: { alias: { '@': process.cwd() } },
    define: {
      __TMATE_NATIVE_BUILD__: '14',
      __TMATE_DISTRIBUTION__: JSON.stringify('vivo'),
    },
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => app.close());
  const { allowVehicleAccess } = await app.ssrLoadModule(
    '/lib/native-privacy.ts',
  );
  assert.equal(await allowVehicleAccess(), false);
  const { getBundledAppInfo, supportsInAppUpdateCheck } =
    await app.ssrLoadModule('/lib/app-updater.ts');
  assert.equal(getBundledAppInfo().buildNumber, 14);
  assert.equal(supportsInAppUpdateCheck('android'), false);
  const { ConnectionSettings } = await app.ssrLoadModule(
    '/components/connection-settings.tsx',
  );
  const { RecordDetailPane } = await app.ssrLoadModule(
    '/components/record-detail.tsx',
  );
  const { makeDemo } = await app.ssrLoadModule('/lib/data.ts');
  const { demoTrack } = await app.ssrLoadModule('/lib/demo-samples.ts');
  const { demoDriveDetail } = await app.ssrLoadModule('/lib/drive-detail.ts');
  const record = makeDemo(1).drives[0];
  for (const connection of [
    null,
    { mode: 'saas', base: 'https://tmate.cloud', session: 1 },
    { mode: 'saas', base: 'https://cloud.example', session: 2 },
    { mode: 'grafana', base: 'https://grafana.example', session: 3 },
    { mode: 'server', base: 'https://server.example', session: 4 },
  ]) {
    const client = new QueryClient();
    client.setQueryData(
      ['detail', connection?.session, 1, 'drive', record.id],
      demoTrack(record),
    );
    client.setQueryData(
      ['drive-telemetry', connection?.session, 1, record.id],
      demoDriveDetail(record),
    );
    const props = {
      connection,
      currency: 'CNY',
      carId: 1,
      mapProvider: 'amap',
      osmStyle: 'voyager',
      amapKey: 'a'.repeat(32),
    };
    const html = renderToStaticMarkup(
      h(
        QueryClientProvider,
        { client },
        h(ConnectionSettings, {
          ...props,
          localService: true,
          onEnterDemo: () => {},
          electricityPrice: '',
          allowUpdateCheck: false,
        }),
        h(RecordDetailPane, {
          ...props,
          kind: 'drives',
          detail: { type: 'drive', record },
        }),
      ),
    );
    assert.match(html, /settings-tab-source/);
    assert.match(html, /settings-tab-version/);
    assert.match(html, /Trip metrics/);
    assert.match(html, /Trip charts/);
    assert.match(html, /1\.68/);
    if (!connection) assert.match(html, /Try demo/);
    assert.doesNotMatch(
      html,
      /settings-tab-map|test-web-key|amap-web-key|藏南全览|边界测试|OpenStreetMap|cartocdn|restapi\.amap/,
    );
    assert.match(html, /trip-map-canvas/);
    assert.match(html, /Amap trip map/);
    assert.equal(
      client
        .getQueryCache()
        .getAll()
        .some((q) => ['trip-map', 'amap-endpoints'].includes(q.queryKey[0])),
      false,
    );
    client.clear();
  }
});
