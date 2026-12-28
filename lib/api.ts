import { harmony, harmonyHttpsMessage } from './harmony-distribution.ts';
import {
  ANDROID_NAS_ORIGIN,
  isAndroidApp,
  isNativeApp,
  nativeHttpRequest,
  nativeJsonResponse,
} from './native-transport.ts';
import {
  queryGrafanaEndpoint,
  type GrafanaAuth,
  type GrafanaDatasourceInfo,
} from './grafana.ts';
import type { SaasAccount } from './saas.ts';
import {
  CloudMapUnavailableError,
  LEGACY_CLOUD_MAP_UNAVAILABLE,
} from './map-i18n.ts';

export type ConnectionMode = 'grafana' | 'saas' | 'server';

export type Connection = {
  /** Data source mode. Omitted defaults to legacy self-hosted TMate server ('server'). */
  mode?: ConnectionMode;
  base: string;
  key: string;
  session: number;
  auth?: 'cookie';
  grafana?: {
    auth: GrafanaAuth;
    datasource?: GrafanaDatasourceInfo;
  };
  account?: SaasAccount;
};

export const DEFAULT_SAAS_URL = 'https://tmate.cloud';

export function connectionMode(
  connection: Connection | null,
): ConnectionMode | null {
  if (!connection) return null;
  return connection.mode ?? 'server';
}

export function resolveSaasBase(
  input?: string | null,
  fallback = DEFAULT_SAAS_URL,
): string {
  const candidate = (input ?? '').trim() || fallback.trim() || DEFAULT_SAAS_URL;
  return normalizeBase(candidate);
}

export function isTmateCloudConnection(connection: Connection | null): boolean {
  if (!connection || connection.mode === 'grafana') return false;
  try {
    const hostname = new URL(connection.base).hostname.toLowerCase();
    return hostname === 'tmate.cloud' || hostname.endsWith('.tmate.cloud');
  } catch {
    return false;
  }
}

function isPrivateIpv4(hostname: string) {
  const octets = hostname.split('.').map(Number);
  return (
    octets.length === 4 &&
    octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
    (octets[0] === 10 ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168))
  );
}

function isLoopback(hostname: string) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

export function normalizeBase(
  input: string,
  pageOrigin = typeof window === 'undefined' ? '' : window.location.origin,
  androidNative = isAndroidApp(),
  androidHttpOrigin = ANDROID_NAS_ORIGIN,
): string {
  const url = new URL(input.trim());
  if (url.username || url.password || url.search || url.hash)
    throw new Error('服务地址不能包含账号、密码或查询参数');
  // Browser HTTP is same-origin only. Android additionally permits one NAS
  // origin through native networking; public sites and iOS still require HTTPS.
  const sameLanOrigin =
    isPrivateIpv4(url.hostname) && url.origin === pageOrigin;
  const androidNas =
    androidNative &&
    !!androidHttpOrigin &&
    url.origin === androidHttpOrigin &&
    url.pathname === '/';
  if (
    url.protocol !== 'https:' &&
    (harmony ||
      !(
        url.protocol === 'http:' &&
        (isLoopback(url.hostname) || sameLanOrigin || androidNas)
      ))
  )
    throw new Error(
      harmony
        ? harmonyHttpsMessage
        : '请使用 HTTPS；明文 HTTP 仅支持本机、同源局域网网页或受信任局域网配置地址',
    );
  return url.toString().replace(/\/+$/, '');
}

// Grafana instances are often reverse-proxied under a sub-path (e.g. https://nas.example.com/grafana).
export function normalizeGrafanaBase(
  input: string,
  pageOrigin = typeof window === 'undefined' ? '' : window.location.origin,
  androidNative = isAndroidApp(),
  androidHttpOrigin = ANDROID_NAS_ORIGIN,
): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('请输入 Grafana 地址');
  const url = new URL(trimmed);
  if (url.username || url.password || url.search || url.hash)
    throw new Error('Grafana 地址不能包含账号、密码或查询参数');
  const sameLanOrigin =
    isPrivateIpv4(url.hostname) && url.origin === pageOrigin;
  const androidNas =
    androidNative && !!androidHttpOrigin && url.origin === androidHttpOrigin;
  if (
    url.protocol !== 'https:' &&
    (harmony ||
      !(
        url.protocol === 'http:' &&
        (isLoopback(url.hostname) || sameLanOrigin || androidNas)
      ))
  )
    throw new Error(
      harmony
        ? harmonyHttpsMessage
        : 'Grafana 地址请使用 HTTPS；明文 HTTP 仅支持本机、同源局域网网页或受信任局域网配置地址',
    );
  return url.toString().replace(/\/+$/, '');
}

export async function api<T>(
  connection: Connection,
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', forwardAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    if (connection.mode === 'grafana') {
      if (!connection.grafana) throw new Error('Grafana 连接配置不完整');
      return await queryGrafanaEndpoint<T>(
        {
          base: connection.base,
          auth: connection.grafana.auth,
          datasource: connection.grafana.datasource,
        },
        path,
        controller.signal,
      );
    }

    if (
      connection.auth === 'cookie' &&
      (typeof window === 'undefined' ||
        connection.base !== window.location.origin)
    )
      throw new Error('设备授权仅能用于当前网页服务');
    const url = `${connection.base}/api${path}`;
    const headers: Record<string, string> =
      connection.auth === 'cookie'
        ? {}
        : { Authorization: `Bearer ${connection.key}` };

    const response =
      isAndroidApp() &&
      connection.base === ANDROID_NAS_ORIGIN &&
      connection.auth !== 'cookie'
        ? await nativeJsonResponse(url, headers, controller.signal)
        : isNativeApp() && connection.auth !== 'cookie'
          ? await nativeHttpRequest(
              { url, method: 'GET', headers, responseType: 'json' },
              controller.signal,
            )
          : await fetch(url, {
              headers,
              signal: controller.signal,
              cache: 'no-store',
              credentials:
                connection.auth === 'cookie' ? 'same-origin' : 'omit',
              redirect: 'error',
            });
    if (!response.ok) {
      if (response.status === 401)
        throw new Error(
          connection.mode === 'saas'
            ? '云服务登录状态已失效，请到设置重新登录'
            : '访问密钥无效，请到设置重新连接',
        );
      if (response.status === 403 && connection.mode === 'saas')
        throw new Error('当前云服务账号权限已失效或无权访问，请检查账号状态');
      if (response.status === 429) throw new Error('请求较多，请稍后刷新');
      if (path.includes('/map?')) {
        const data = (await response.json().catch(() => null)) as {
          error?: unknown;
        } | null;
        if (
          response.status === 503 &&
          (connection.mode === 'saas' || isTmateCloudConnection(connection)) &&
          data?.error === LEGACY_CLOUD_MAP_UNAVAILABLE
        ) {
          throw new CloudMapUnavailableError();
        }
        throw new Error(
          typeof data?.error === 'string'
            ? data.error.slice(0, 180)
            : '地图暂时加载失败，请重试',
        );
      }
      throw new Error('数据服务暂时不可用，请检查连接后重试');
    }
    return (await response.json()) as T;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted)
      throw new Error('连接超时，请检查网络后重试');
    if (error instanceof TypeError)
      throw new Error('无法连接数据服务，请检查服务地址、网络和跨域设置');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
