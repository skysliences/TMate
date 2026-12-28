import { nativeBuild, hasNativePrivacy } from './native-privacy.ts';
import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from '@capacitor/core';
import { harmony } from './harmony-distribution.ts';
import type { Connection } from './api.ts';
import { LocalizedError, nativeUpdateError } from './localized-errors.ts';
import {
  SAAS_API_URL,
  isAndroidApp,
  isIosApp,
  isNativeApp,
  nativeHttpRequest,
} from './native-transport.ts';

export const APP_VERSION = '1.2.8';
export const APP_BUILD_NUMBER = 12;
const IOS_APP_VERSION = '1.3.0';
const IOS_APP_BUILD_NUMBER = 14;
export const DEFAULT_UPDATE_SERVER = 'https://tmate.cloud';

export type AppPlatform = 'android' | 'ios' | 'web' | 'harmony';

export type InstalledAppInfo = {
  version: string;
  buildNumber: number;
  platform: AppPlatform;
};

export type AppReleasePayload = {
  id: number;
  platform: 'android' | 'ios' | 'all';
  channel: 'stable' | 'beta';
  version: string;
  buildNumber: number;
  minSupportedVersion: string;
  forceUpdate: boolean;
  title: string;
  releaseNotes: string;
  downloadUrl: string;
  sha256: string;
  fileSizeBytes: number;
  publishedAt: string;
};

export type AppUpdateCheckResult = {
  checkedAt: string;
  serverBaseUrl: string;
  currentVersion: string;
  currentBuild: number;
  platform: AppPlatform;
  hasUpdate: boolean;
  forceUpdate: boolean;
  latest: AppReleasePayload | null;
};

export type DownloadProgressEvent = {
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
};

type AppUpdaterNativePlugin = {
  getAppInfo(): Promise<{
    version: string;
    buildNumber: number;
    packageName?: string;
  }>;
  downloadAndInstall(options: {
    url: string;
    sha256?: string;
    fileName?: string;
  }): Promise<{ status: 'installing' | 'permission_required' }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
};

const NativeAppUpdater = registerPlugin<AppUpdaterNativePlugin>('AppUpdater');

export function detectAppPlatform(): AppPlatform {
  if (harmony) return 'harmony';
  if (!Capacitor.isNativePlatform()) return 'web';
  const platform = Capacitor.getPlatform();
  if (platform === 'android') return 'android';
  if (platform === 'ios') return 'ios';
  return 'web';
}

export function getBundledAppInfo(): InstalledAppInfo {
  const platform = detectAppPlatform();
  return {
    version: platform === 'ios' ? IOS_APP_VERSION : APP_VERSION,
    buildNumber:
      platform === 'ios' ? IOS_APP_BUILD_NUMBER : nativeBuild || APP_BUILD_NUMBER,
    platform,
  };
}

/**
 * App Store Review Guideline 2.4.5(iv) / 2.5.2 prohibits iOS apps from
 * checking external update servers or directing users to out-of-store downloads.
 * App updates on iOS are handled exclusively through the App Store.
 */
export function supportsInAppUpdateCheck(
  platform: AppPlatform = detectAppPlatform(),
): boolean {
  if (hasNativePrivacy()) return false;
  if (platform === 'android' && isAndroidApp()) {
    return Capacitor.isPluginAvailable('AppUpdater');
  }
  return platform !== 'ios' && platform !== 'harmony';
}

export async function getInstalledAppInfo(): Promise<InstalledAppInfo> {
  const bundledInfo = getBundledAppInfo();
  if (isAndroidApp() && Capacitor.isPluginAvailable('AppUpdater')) {
    try {
      const info = await NativeAppUpdater.getAppInfo();
      if (info?.version) {
        return {
          version: normalizeSemVer(info.version) || bundledInfo.version,
          buildNumber: Number(info.buildNumber) || bundledInfo.buildNumber,
          platform: bundledInfo.platform,
        };
      }
    } catch {
      // Fallback to bundled build constants if native plugin isn't present.
    }
  }
  return bundledInfo;
}

export function normalizeSemVer(raw: string): string {
  const cleaned = raw.trim().replace(/^v/i, '');
  const core = cleaned.split(/[-+]/)[0] || '';
  const match = core.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/);
  if (!match) return '';
  return `${Number(match[1] ?? 0)}.${Number(match[2] ?? 0)}.${Number(match[3] ?? 0)}`;
}

export function compareSemVer(a: string, b: string): -1 | 0 | 1 {
  const pa = (normalizeSemVer(a) || '0.0.0').split('.').map(Number);
  const pb = (normalizeSemVer(b) || '0.0.0').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) > (pb[i] ?? 0)) return 1;
    if ((pa[i] ?? 0) < (pb[i] ?? 0)) return -1;
  }
  return 0;
}

export function isBelowMinimumVersion(
  currentVersion: string,
  minimumVersion?: string,
): boolean {
  const minimum = normalizeSemVer(minimumVersion ?? '');
  return Boolean(minimum) && compareSemVer(currentVersion, minimum) < 0;
}

export function evaluateClientUpdate(
  current: { version: string; buildNumber?: number },
  latest: Pick<
    AppReleasePayload,
    'version' | 'buildNumber' | 'minSupportedVersion' | 'forceUpdate'
  >,
): { hasUpdate: boolean; forceUpdate: boolean } {
  const cmp = compareSemVer(latest.version, current.version);
  const curBuild = Number(current.buildNumber ?? 0);
  const hasUpdate =
    cmp > 0 || (cmp === 0 && curBuild > 0 && latest.buildNumber > curBuild);
  if (!hasUpdate) return { hasUpdate: false, forceUpdate: false };
  return {
    hasUpdate: true,
    forceUpdate:
      Boolean(latest.forceUpdate) ||
      isBelowMinimumVersion(current.version, latest.minSupportedVersion),
  };
}

export function normalizeUpdateServerBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('更新服务地址格式无效，请填写完整 https:// 域名');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('更新服务地址仅支持 http:// 或 https://');
  }
  if (parsed.username || parsed.password || parsed.hash) {
    throw new Error('更新服务地址不能包含凭据或锚点');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function resolveUpdateServerUrl(options: {
  customUrl?: string;
  connection?: Connection | null;
}): string {
  const custom = (options.customUrl || '').trim();
  if (custom) {
    try {
      return normalizeUpdateServerBase(custom);
    } catch {
      // Fall through to connection/default if malformed preference exists.
    }
  }
  if (options.connection?.mode === 'saas' && options.connection.base) {
    return options.connection.base.replace(/\/+$/, '');
  }
  if (SAAS_API_URL) {
    return SAAS_API_URL.replace(/\/+$/, '');
  }
  return DEFAULT_UPDATE_SERVER;
}

export function formatReleaseSize(bytes?: number, language = 'en-US'): string {
  if (!bytes || bytes <= 0) return '';
  const megabytes = bytes >= 1024 * 1024;
  const digits = megabytes ? 1 : 0;
  const formatted = new Intl.NumberFormat(language, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(megabytes ? bytes / (1024 * 1024) : Math.max(1, bytes / 1024));
  return `${formatted} ${megabytes ? 'MB' : 'KB'}`;
}

export function isDirectApkUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /\.apk$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function parseUpdateResponse(payload: unknown): {
  latest: AppReleasePayload | null;
  forceUpdate: boolean;
} {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new LocalizedError('updateCheckInvalidResponse');

  const { latest, forceUpdate, hasUpdate } = payload as {
    latest?: unknown;
    forceUpdate?: unknown;
    hasUpdate?: unknown;
  };
  if (
    (forceUpdate !== undefined && typeof forceUpdate !== 'boolean') ||
    (hasUpdate !== undefined && typeof hasUpdate !== 'boolean')
  )
    throw new LocalizedError('updateCheckInvalidResponse');

  if (latest == null) {
    if (hasUpdate === true || (latest === undefined && hasUpdate !== false))
      throw new LocalizedError('updateCheckInvalidResponse');
    return { latest: null, forceUpdate: false };
  }

  if (typeof latest !== 'object' || Array.isArray(latest))
    throw new LocalizedError('updateCheckInvalidResponse');

  const release = latest as AppReleasePayload;
  const textFields = [
    'minSupportedVersion',
    'title',
    'releaseNotes',
    'downloadUrl',
    'sha256',
  ] as const;
  if (
    typeof release.version !== 'string' ||
    !normalizeSemVer(release.version) ||
    (release.forceUpdate != null && typeof release.forceUpdate !== 'boolean') ||
    (release.buildNumber != null && !Number.isSafeInteger(release.buildNumber)) ||
    (release.fileSizeBytes != null && !Number.isFinite(release.fileSizeBytes)) ||
    textFields.some(
      (field) => release[field] != null && typeof release[field] !== 'string',
    )
  )
    throw new LocalizedError('updateCheckInvalidResponse');

  return { latest: release, forceUpdate: forceUpdate === true };
}

export async function checkForAppUpdate(options: {
  serverBaseUrl: string;
  platform: AppPlatform;
  version: string;
  buildNumber: number;
  channel?: 'stable' | 'beta';
  signal?: AbortSignal;
  fetcher?: (url: string, signal: AbortSignal) => Promise<Response>;
}): Promise<AppUpdateCheckResult> {
  if (!supportsInAppUpdateCheck(options.platform)) {
    return {
      checkedAt: new Date().toISOString(),
      serverBaseUrl: '',
      currentVersion: options.version,
      currentBuild: options.buildNumber,
      platform: options.platform,
      hasUpdate: false,
      forceUpdate: false,
      latest: null,
    };
  }
  const base = normalizeUpdateServerBase(options.serverBaseUrl);
  const queryPlatform = options.platform === 'web' ? 'android' : options.platform;
  const qs = new URLSearchParams({
    platform: queryPlatform,
    version: options.version,
    build: String(options.buildNumber),
    channel: options.channel ?? 'stable',
  });
  const endpoint = `${base}/api/public/app-update?${qs.toString()}`;
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const timer = options.signal
    ? null
    : setTimeout(() => controller.abort(), 10000);

  try {
    const res = options.fetcher
      ? await options.fetcher(endpoint, signal)
      : isNativeApp()
        ? await nativeHttpRequest(
            {
              url: endpoint,
              method: 'GET',
              headers: { Accept: 'application/json' },
              responseType: 'text',
              connectTimeout: 8000,
              readTimeout: 10000,
            },
            signal,
          )
        : await fetch(endpoint, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal,
          });

    if (!res.ok) {
      throw new LocalizedError('updateCheckHttp', res.status);
    }

    const payload = await res.json().catch((error: unknown) => {
      if (signal.aborted) throw error;
      throw new LocalizedError('updateCheckInvalidResponse');
    });
    const { latest, forceUpdate: serverRequiresUpdate } =
      parseUpdateResponse(payload);

    const evaluated = latest
      ? evaluateClientUpdate(
          { version: options.version, buildNumber: options.buildNumber },
          latest,
        )
      : { hasUpdate: false, forceUpdate: false };

    const hasUpdate = Boolean(latest && evaluated.hasUpdate);
    const forceUpdate = Boolean(
      hasUpdate && (serverRequiresUpdate || evaluated.forceUpdate),
    );

    return {
      checkedAt: new Date().toISOString(),
      serverBaseUrl: base,
      currentVersion: options.version,
      currentBuild: options.buildNumber,
      platform: options.platform,
      hasUpdate,
      forceUpdate,
      latest,
    };
  } catch (error) {
    if (options.signal?.aborted || error instanceof LocalizedError) throw error;
    if (controller.signal.aborted)
      throw new Error('连接超时，请检查网络后重试');
    throw new Error('检查更新失败，请稍后重试', { cause: error });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function performAppUpdate(
  release: AppReleasePayload,
  onProgress?: (event: DownloadProgressEvent) => void,
): Promise<{
  mode: 'native-apk' | 'external';
  status: 'installing' | 'permission_required' | 'opened';
}> {
  if (isIosApp()) {
    throw new Error('iOS 版本请直接通过 App Store 获取更新');
  }
  if (!supportsInAppUpdateCheck()) {
    throw new Error('此版本请直接通过 Google Play 获取更新');
  }
  const url = (release.downloadUrl || '').trim();
  if (!url) throw new Error('该版本尚未配置下载地址，请联系管理员');

  // Native Android direct APK download + SHA-256 verification + system installer
  if (isAndroidApp() && isDirectApkUrl(url)) {
    let listener: PluginListenerHandle | null = null;
    try {
      if (onProgress) {
        listener = await NativeAppUpdater.addListener(
          'downloadProgress',
          onProgress,
        );
      }
      const safeName = `tmate-${normalizeSemVer(release.version) || 'update'}.apk`;
      const result = await NativeAppUpdater.downloadAndInstall({
        url,
        sha256: release.sha256 || undefined,
        fileName: safeName,
      });
      return { mode: 'native-apk', status: result.status };
    } catch (error) {
      throw nativeUpdateError(error);
    } finally {
      if (listener) {
        await listener.remove().catch(() => {});
      }
    }
  }

  // iOS App Store / TestFlight / Web / non-APK URL -> open externally
  if (typeof window !== 'undefined') {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.href = url;
    }
  }
  return { mode: 'external', status: 'opened' };
}
