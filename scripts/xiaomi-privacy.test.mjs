import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

void test('Xiaomi has complete offline dialogs and matching policy paths for each app language', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = await createServer({
    root,
    configFile: false,
    appType: 'custom',
    resolve: { alias: { '@': root } },
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { languages, createTranslator } =
      await server.ssrLoadModule('/lib/i18n.tsx');
    const dir = 'android/app/src/xiaomi/';
    const source = readFileSync('PRIVACY.md', 'utf8').trim();
    const sections = source.split(/\r?\n\r?\n/);
    const names = [
      'accept',
      'decline',
      'cancel',
      'close',
      'withdraw',
      'confirm',
      'error',
      'vehicle_title',
      'vehicle_copy',
    ];
    for (const tag of Object.keys(languages)) {
      const t = createTranslator(tag);
      const code = tag.startsWith('zh-') ? tag : tag.split('-')[0];
      const suffix =
        { 'zh-CN': '-zh', 'zh-TW': '-zh-rTW', en: '', id: '-in' }[code] ??
        '-' + code;
      const xml = readFileSync(
        dir + 'res/values' + suffix + '/privacy_strings.xml',
        'utf8',
      );
      const strings = Object.fromEntries(
        [
          ...xml.matchAll(/<string name="privacy_(\w+)">([^<]+)<\/string>/g),
        ].map(([, name, value]) => [name, value]),
      );
      for (const name of names)
        assert.ok(strings[name]?.trim(), tag + ' ' + name);
      assert.notEqual(strings.accept, strings.decline);
      const body =
        code === 'zh-CN'
          ? source
          : readFileSync(
              dir + 'assets/privacy/' + code + '.txt',
              'utf8',
            ).trim();
      assert.equal(body.split(/\r?\n\r?\n/).length, sections.length, tag);
      for (const token of [
        '贵州不够科技有限公司',
        'chinabugotech@gmail.com',
        '2026',
        'TeslaMate',
        'TMate Cloud',
        'Grafana',
        'https://tmate.cloud',
        'tile.openstreetmap.org',
        'basemaps.cartocdn.com',
        'restapi.amap.com',
        '30',
        '400',
        'HTTPS',
        strings.accept,
        strings.decline,
        [t('设置'), t('版本'), t('隐私政策与数据说明')].join(' → '),
        [t('设置'), t('数据源')].join(' → '),
        [t('设置'), t('地图')].join(' → '),
      ]) {
        assert.ok(body.includes(token), tag + ' missing ' + token);
      }
    }
  } finally {
    await server.close();
  }
});
