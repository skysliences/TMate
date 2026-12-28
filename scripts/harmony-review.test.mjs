import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
void test(`harmony enforces the channel policy for hosted map requests`, async (t) => {
  const app = await createServer({
    root: process.cwd(),
    configFile: false,
    appType: 'custom',
    define: {
      __TMATE_NATIVE_BUILD__: '1',
      __TMATE_DISTRIBUTION__: JSON.stringify('harmony'),
    },
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => app.close());
  const {
    api: channelApi,
    normalizeBase,
    normalizeGrafanaBase,
  } = await app.ssrLoadModule('/lib/api.ts');
  for (const normalize of [normalizeBase, normalizeGrafanaBase]) {
    for (const url of ['http://localhost:3000', 'http://192.168.1.33']) {
      assert.throws(() => normalize(url, url), {
        message: '请使用 HTTPS 地址，局域网连接也需要 HTTPS。',
      });
    }
    assert.equal(
      normalize('https://service.example/'),
      'https://service.example',
    );
  }
  const calls = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      setTimeout,
      tmateHarmony: {
        send(raw) {
          const req = JSON.parse(raw);
          calls.push(req);
          window.tmateReply(
            req.id,
            true,
            JSON.stringify({
              status: 200,
              url: req.url,
              data: '{"zoom":12}',
              headers: { 'content-type': 'application/json' },
            }),
          );
        },
      },
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const path = '/cars/1/drives/2/map?focus=route&zoom=0';
  const result = await channelApi(
    { mode: 'saas', base: 'https://tmate.cloud', key: 'demo', session: 1 },
    path,
  );
  assert.equal(result.zoom, 12);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://tmate.cloud/api' + path);
  assert.equal(calls[0].authorization, 'Bearer demo');
});
void test(`harmony enforces its trip map policy for every connection, even with old preferences`, async (t) => {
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
      __TMATE_NATIVE_BUILD__: '1',
      __TMATE_DISTRIBUTION__: JSON.stringify('harmony'),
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
  assert.equal(getBundledAppInfo().buildNumber, 1);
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
    assert.match(html, /settings-tab-map/);
    assert.match(html, /trip-map-canvas/);
    if (connection?.base === 'https://tmate.cloud') {
      assert.doesNotMatch(html, /restapi\.amap/);
      assert.match(html, /trip-map/);
    } else {
      assert.match(html, /restapi\.amap\.com\/v3\/staticmap/);
    }
    if (!connection)
      for (const style of ['osm', 'voyager']) {
        const preview = renderToStaticMarkup(
          h(
            QueryClientProvider,
            { client },
            h(RecordDetailPane, {
              ...props,
              connection: null,
              kind: 'drives',
              detail: { type: 'drive', record },
              mapProvider: 'osm',
              osmStyle: style,
              amapKey: '',
            }),
          ),
        );
        assert.match(preview, /Huawei Map Kit/);
        assert.doesNotMatch(preview, /openstreetmap|cartocdn|restapi\.amap/i);
      }
    client.clear();
  }
});
