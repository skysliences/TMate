import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkForAppUpdate,
  compareSemVer,
  DEFAULT_UPDATE_SERVER,
  evaluateClientUpdate,
  formatReleaseSize,
  isBelowMinimumVersion,
  isDirectApkUrl,
  resolveUpdateServerUrl,
  supportsInAppUpdateCheck,
} from './app-updater.ts';
import {
  LocalizedError,
  localizedMessage,
  nativeUpdateError,
  translateDisplayError,
} from './localized-errors.ts';

void test('update errors translate structured status codes and preserve the Android failure type', async () => {
  const identity = (message: string) => message;
  const downloadError = nativeUpdateError({ code: 'TMATE_APK_HTTP', data: { status: 404 } });
  assert.equal(
    translateDisplayError(downloadError, 'de-DE', identity),
    'Das Update konnte nicht heruntergeladen werden (HTTP 404).',
  );
  assert.equal(
    translateDisplayError(downloadError, 'en-US', identity),
    'Could not download the update (HTTP 404).',
  );
  const checksumError = nativeUpdateError({ code: 'TMATE_APK_CHECKSUM' });
  assert.match(translateDisplayError(checksumError, 'ja-JP', identity), /SHA-256.*中止/);
  assert.equal(nativeUpdateError({ code: 'TMATE_APK_HTTP' }).id, 'apkInstall');
  await assert.rejects(
    checkForAppUpdate({
      serverBaseUrl: 'https://tmate.cloud',
      version: '1.2.8',
      buildNumber: 12,
      platform: 'android',
      fetcher: async () => new Response(null, { status: 503 }),
    }),
    (error) => {
      assert.ok(error instanceof LocalizedError);
      assert.equal(translateDisplayError(error, 'en-US', identity), 'The update service returned HTTP 503.');
      return true;
    },
  );
});

void test('update sizes use the selected locale decimal separator', () => {
  assert.equal(formatReleaseSize(1024 * 1024 * 1.5, 'de-DE'), '1,5 MB');
  assert.equal(formatReleaseSize(1024 * 1024 * 1.5, 'en-US'), '1.5 MB');
  assert.equal(formatReleaseSize(1024, 'de-DE'), '1 KB');
});

void test('successful HTTP responses with invalid update metadata display a localized error', async () => {
  const responses = [
    '<!doctype html><title>Proxy sign-in</title>',
    'null',
    '[]',
    '{"hasUpdate":true,"latest":null}',
    '{"latest":{"version":123}}',
    '{"latest":{"version":"1.3.0","minSupportedVersion":42}}',
  ];
  for (const body of responses) {
    await assert.rejects(
      checkForAppUpdate({
        serverBaseUrl: 'https://update.example',
        version: '1.2.8',
        buildNumber: 12,
        platform: 'android',
        fetcher: async () => new Response(body),
      }),
      (error) => {
        assert.ok(error instanceof LocalizedError);
        assert.equal(error.id, 'updateCheckInvalidResponse');
        assert.match(translateDisplayError(error, 'de-DE', (message) => message), /ungültige Antwort/);
        return true;
      },
    );
  }

  const result = await checkForAppUpdate({
    serverBaseUrl: 'https://update.example',
    version: '1.2.8',
    buildNumber: 12,
    platform: 'android',
    fetcher: async () => Response.json({ hasUpdate: false, forceUpdate: false, latest: null }),
  });
  assert.equal(result.hasUpdate, false);
  assert.equal(result.latest, null);
});

void test('a release can require an update without the installed version falling below the minimum', () => {
  const current = { version: '1.2.8', buildNumber: 12 };
  const latest = { version: '1.2.9', buildNumber: 13, minSupportedVersion: '1.0.0', forceUpdate: true };
  assert.deepEqual(evaluateClientUpdate(current, latest), { hasUpdate: true, forceUpdate: true });
  assert.equal(isBelowMinimumVersion(current.version, latest.minSupportedVersion), false);
  assert.equal(isBelowMinimumVersion(current.version, '1.2.8'), false);
  assert.equal(isBelowMinimumVersion(current.version, 'v1.2.9'), true);
  assert.equal(isBelowMinimumVersion(current.version, 'invalid'), false);
  assert.equal(localizedMessage('requiredUpdate', 'en-US'), 'An update is required to continue using TMate.');
});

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
  assert.equal(isDirectApkUrl('https://apps.apple.com/app/id123456'), false);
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

void test('Xiaomi never calls an update endpoint even with an updater installed', async (t) => {
  const { Capacitor } = await import('@capacitor/core');
  t.mock.method(Capacitor, 'isPluginAvailable', (name: string) =>
    ['XiaomiPrivacy', 'AppUpdater'].includes(name),
  );
  assert.equal(supportsInAppUpdateCheck('android'), false);
  const fetcher = t.mock.fn(async () => new Response('{}'));
  const result = await checkForAppUpdate({
    serverBaseUrl: DEFAULT_UPDATE_SERVER,
    platform: 'android',
    version: '1.2.6',
    buildNumber: 11,
    fetcher,
  });
  assert.equal(fetcher.mock.callCount(), 0);
  assert.equal(result.hasUpdate, false);
});
