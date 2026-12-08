import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkForAppUpdate,
  compareSemVer,
  DEFAULT_UPDATE_SERVER,
  evaluateClientUpdate,
  isDirectApkUrl,
  resolveUpdateServerUrl,
  supportsInAppUpdateCheck,
} from './app-updater.ts';

void test('compareSemVer handles prefixes, patch differences, and malformed strings', () => {
  assert.equal(compareSemVer('1.2.6', '1.2.5'), 1);
  assert.equal(compareSemVer('v1.3.0', '1.2.9'), 1);
  assert.equal(compareSemVer('1.2.5', '1.2.5'), 0);
  assert.equal(compareSemVer('1.2.4', '1.2.5'), -1);
  assert.equal(compareSemVer('2.0', '1.9.9'), 1);
});

void test('evaluateClientUpdate distinguishes optional, build-number, and forced updates', () => {
  const release = {
    version: '1.3.0',
    buildNumber: 10,
    minSupportedVersion: '1.2.0',
    forceUpdate: false,
  };

  assert.deepEqual(
    evaluateClientUpdate({ version: '1.2.5', buildNumber: 8 }, release),
    { hasUpdate: true, forceUpdate: false },
  );

  // Older than minSupportedVersion -> forced update even when forceUpdate=false
  assert.deepEqual(
    evaluateClientUpdate({ version: '1.1.9', buildNumber: 5 }, release),
    { hasUpdate: true, forceUpdate: true },
  );

  // Same version but higher build number -> update available
  assert.deepEqual(
    evaluateClientUpdate({ version: '1.3.0', buildNumber: 9 }, release),
    { hasUpdate: true, forceUpdate: false },
  );

  // Already on same version & build -> no update
  assert.deepEqual(
    evaluateClientUpdate({ version: '1.3.0', buildNumber: 10 }, release),
    { hasUpdate: false, forceUpdate: false },
  );
});

void test('resolveUpdateServerUrl prioritizes custom URL > SaaS connection > default', () => {
  assert.equal(
    resolveUpdateServerUrl({ customUrl: 'https://update.example.com/' }),
    'https://update.example.com',
  );
  assert.equal(
    resolveUpdateServerUrl({
      connection: {
        mode: 'saas',
        base: 'https://cloud.example.com/',
        key: 'tok',
        session: 1,
      },
    }),
    'https://cloud.example.com',
  );
  assert.equal(resolveUpdateServerUrl({}), DEFAULT_UPDATE_SERVER);
});

void test('isDirectApkUrl identifies APK packages cleanly', () => {
  assert.equal(
    isDirectApkUrl('https://tmate.cloud/downloads/tmate-1.3.0.apk?sig=1'),
    true,
  );
  assert.equal(
    isDirectApkUrl('https://apps.apple.com/app/id123456'),
    false,
  );
});

void test('checkForAppUpdate parses SaaS update API response and evaluates forceUpdate', async () => {
  let requestedUrl = '';
  const result = await checkForAppUpdate({
    serverBaseUrl: 'https://tmate.cloud',
    platform: 'android',
    version: '1.1.0',
    buildNumber: 4,
    fetcher: async (url) => {
      requestedUrl = url;
      return new Response(
        JSON.stringify({
          hasUpdate: true,
          forceUpdate: true,
          latest: {
            id: 2,
            platform: 'android',
            channel: 'stable',
            version: '1.3.0',
            buildNumber: 10,
            minSupportedVersion: '1.2.0',
            forceUpdate: false,
            title: 'TMate v1.3.0',
            releaseNotes: '支持自动更新',
            downloadUrl: 'https://tmate.cloud/downloads/tmate-1.3.0.apk',
            sha256: '',
            fileSizeBytes: 12000000,
            publishedAt: '2026-12-07T08:00:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  assert.equal(
    requestedUrl,
    'https://tmate.cloud/api/public/app-update?platform=android&version=1.1.0&build=4&channel=stable',
  );
  assert.equal(result.hasUpdate, true);
  assert.equal(result.forceUpdate, true);
  assert.equal(result.latest?.version, '1.3.0');
});

void test('iOS disables in-app external update checks for App Store Guideline 2.5.2 compliance', async () => {
  assert.equal(supportsInAppUpdateCheck('ios'), false);
  assert.equal(supportsInAppUpdateCheck('android'), true);
  assert.equal(supportsInAppUpdateCheck('web'), true);

  let called = false;
  const result = await checkForAppUpdate({
    serverBaseUrl: 'https://tmate.cloud',
    platform: 'ios',
    version: '1.0.0',
    buildNumber: 1,
    fetcher: async () => {
      called = true;
      throw new Error('iOS must never contact external update server');
    },
  });
  assert.equal(called, false);
  assert.equal(result.hasUpdate, false);
  assert.equal(result.forceUpdate, false);
  assert.equal(result.latest, null);
});
