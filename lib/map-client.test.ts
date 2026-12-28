import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAmapStaticFrame,
  buildOsmMapFrame,
  isValidAmapKey,
  normalizeAmapKey,
  panAmapCenter,
  parseAmapRegeocode,
  reverseGeocodeAmap,
  toGcj02,
} from './map-client.ts';
import { languages } from './language.ts';
import {
  cloudMapUnavailableMessage,
  formatAmapAddress,
  formatPlaceName,
} from './map-i18n.ts';

const sampleTrack = [
  { latitude: 31.205, longitude: 121.45 },
  { latitude: 31.215, longitude: 121.462 },
  { latitude: 31.225, longitude: 121.475 },
];

void test('open-source tile map builds aligned tiles, supports pan/zoom and attribution without any API key', () => {
  const frame = buildOsmMapFrame(sampleTrack, 'route', 0, 'voyager');
  assert.ok(frame);
  assert.equal(frame.width, 640);
  assert.equal(frame.height, 360);
  assert.equal(frame.pointCount, 3);
  assert.ok(frame.tiles.length >= 4);
  assert.ok(
    frame.tiles.every((t) =>
      t.url.includes('basemaps.cartocdn.com/rastertiles/voyager'),
    ),
  );
  assert.match(frame.attribution, /OpenStreetMap/);

  const panned = buildOsmMapFrame(sampleTrack, 'route', 0, 'voyager', {
    dx: 40,
    dy: -25,
  });
  assert.ok(panned);
  assert.equal(Number((panned.start[0] - frame.start[0]).toFixed(2)), 40);
  assert.equal(Number((panned.start[1] - frame.start[1]).toFixed(2)), -25);

  const osmStandard = buildOsmMapFrame(sampleTrack, 'start', 1, 'osm');
  assert.ok(osmStandard);
  assert.equal(osmStandard.zoom, 17);
  assert.ok(
    osmStandard.tiles.every((t) => t.url.startsWith('https://tile.openstreetmap.org/')),
  );
});

void test('optional AMap key validation and GCJ-02 static map frame generation', () => {
  const validKey = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  assert.equal(isValidAmapKey(validKey), true);
  assert.equal(normalizeAmapKey(`  ${validKey}  `), validKey);
  assert.equal(normalizeAmapKey('   '), '');
  assert.throws(() => normalizeAmapKey('short-key'), /32 位/);

  assert.equal(buildAmapStaticFrame(sampleTrack, ''), null);
  const frame = buildAmapStaticFrame(sampleTrack, validKey, 'route', 0);
  assert.ok(frame);
  assert.ok(frame.imageUrl.startsWith('https://restapi.amap.com/v3/staticmap?'));
  assert.ok(frame.imageUrl.includes(`key=${validKey}`));
  // GCJ-02 offset in Shanghai shifts WGS-84 slightly east/south relative to raw WGS-84.
  assert.notEqual(frame.center.longitude, 121.4625);
});

void test('AMap viewport uses the exact requested center and zoom without sending track points', () => {
  const key = 'a'.repeat(32);
  const center = { longitude: 94.3, latitude: 28.3 };
  for (const zoom of [5, 6, 7]) {
    const viewport = { center, zoom };
    assert.equal(buildAmapStaticFrame(sampleTrack, '', 'route', 0, viewport), null);
    const frame = buildAmapStaticFrame(sampleTrack, key, 'route', 0, viewport);
    assert.ok(frame);
    const params = new URL(frame.imageUrl).searchParams;
    assert.equal(params.get('location'), '94.300000,28.300000');
    assert.equal(params.get('zoom'), String(zoom));
    assert.equal(params.has('paths'), false);
    assert.equal(params.has('markers'), false);
  }
});

void test('AMap pan shifts the route overlay by the same distance as the map', () => {
  const key = 'a'.repeat(32);
  const frame = buildAmapStaticFrame(sampleTrack, key);
  assert.ok(frame);
  const { zoom } = frame;
  const center = panAmapCenter(frame.center, zoom, 40, -25);
  const moved = buildAmapStaticFrame(sampleTrack, key, 'route', 0, { center, zoom });
  assert.ok(moved);
  for (const point of ['start', 'end'] as const) {
    assert.ok(Math.abs(moved[point][0] - frame[point][0] - 40) < 0.1);
    assert.ok(Math.abs(moved[point][1] - frame[point][1] + 25) < 0.1);
  }
});

void test('parseAmapRegeocode formats street numbers and falls back to nearest road', () => {
  assert.deepEqual(
    parseAmapRegeocode({
      formatted_address: '上海市浦东新区祖冲之路100号',
      addressComponent: {
        province: '上海市',
        city: [],
        district: '浦东新区',
        streetNumber: { street: '祖冲之路', number: '100号' },
      },
    }),
    { label: '上海市浦东新区祖冲之路100号' },
  );
  assert.deepEqual(
    parseAmapRegeocode({
      formatted_address: '上海市浦东新区张江镇',
      addressComponent: {
        province: '上海市',
        district: '浦东新区',
        township: '张江镇',
      },
      roads: [{ name: '世纪大道', distance: '84.4' }],
    }),
    { label: '上海市浦东新区张江镇世纪大道', distanceMeters: 84 },
  );
});

void test('cached Amap distances render in the current language without requesting the address again', async (t) => {
  const [legacyPoint, freshPoint] = sampleTrack;
  const gcj = toGcj02(legacyPoint);
  assert.ok(gcj);
  const legacyCacheKey = `${gcj.longitude.toFixed(5)},${gcj.latitude.toFixed(5)}`;
  let saved = JSON.stringify({
    [legacyCacheKey]: {
      label: '世纪大道（距道路约 84 米）',
      expires: Date.now() + 60_000,
    },
  });
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => saved,
        setItem: (_key: string, value: string) => {
          saved = value;
        },
      },
    },
  });
  t.after(() => {
    if (previousWindow)
      Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      status: '1',
      regeocode: { roads: [{ name: '南京路', distance: 0 }] },
    }),
  );
  const key = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  const legacy = await reverseGeocodeAmap(legacyPoint, key);
  assert.ok(legacy);
  assert.equal(
    formatAmapAddress(legacy, 'en-US'),
    '世纪大道 (about 84 m from the road)',
  );
  assert.equal(
    formatAmapAddress(legacy, 'zh-TW'),
    '世纪大道（距道路約 84 公尺）',
  );
  assert.equal(fetch.mock.callCount(), 0);

  const fresh = await reverseGeocodeAmap(freshPoint, key);
  assert.ok(fresh);
  assert.equal(
    formatAmapAddress(fresh, 'fr-FR'),
    '南京路 (à environ 0 m de la route)',
  );
  assert.deepEqual(await reverseGeocodeAmap(freshPoint, key), fresh);
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(saved, /"label":"南京路","expires":\d+,"distanceMeters":0/);
});

void test('generated map text is localized independently of real location names', () => {
  for (const language of Object.keys(languages) as (keyof typeof languages)[]) {
    for (const placeholder of ['未知地点', '未知起点', '未知终点']) {
      assert.ok(formatPlaceName(placeholder, language));
      if (language !== 'zh-CN')
        assert.notEqual(formatPlaceName(placeholder, language), placeholder);
    }
    assert.ok(cloudMapUnavailableMessage(language));
    assert.ok(
      formatAmapAddress(
        { label: '南京路', distanceMeters: 42 },
        language,
      ).startsWith('南京路'),
    );
  }
  assert.equal(formatPlaceName('未知地点咖啡馆', 'en-US'), '未知地点咖啡馆');
  assert.equal(
    formatPlaceName('示例道路（距道路约 12 米）', 'en-US'),
    '示例道路（距道路约 12 米）',
  );
  assert.equal(
    formatPlaceName('家 · 示例道路（距道路约 12 米）', 'en-US', {
      info: { source: 'amap', precision: 'nearest-road' },
      formatLocale: 'en-US-u-nu-arab',
    }),
    '家 · 示例道路 (about ١٢ m from the road)',
  );
  assert.equal(
    formatPlaceName('家', 'en-US', { translateDemo: () => 'Home' }),
    'Home',
  );
});
