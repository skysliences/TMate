import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAmapStaticFrame,
  buildOsmMapFrame,
  isValidAmapKey,
  normalizeAmapKey,
  parseAmapRegeocode,
} from './map-client.ts';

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

void test('parseAmapRegeocode formats street numbers and falls back to nearest road', () => {
  assert.equal(
    parseAmapRegeocode({
      formatted_address: '上海市浦东新区祖冲之路100号',
      addressComponent: {
        province: '上海市',
        city: [],
        district: '浦东新区',
        streetNumber: { street: '祖冲之路', number: '100号' },
      },
    }),
    '上海市浦东新区祖冲之路100号',
  );
  assert.equal(
    parseAmapRegeocode({
      formatted_address: '上海市浦东新区张江镇',
      addressComponent: {
        province: '上海市',
        district: '浦东新区',
        township: '张江镇',
      },
      roads: [{ name: '世纪大道', distance: '84.4' }],
    }),
    '上海市浦东新区张江镇世纪大道（距道路约 84 米）',
  );
});
