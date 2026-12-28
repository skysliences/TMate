import {
  Capacitor,
  CapacitorHttp,
  type HttpOptions,
  type HttpResponse,
} from '@capacitor/core';

import { harmony, harmonyHttpsMessage } from './harmony-distribution.ts';
import { harmonyRequest } from './harmony-bridge.ts';
import mobileConfig from '../mobile.config.json' with { type: 'json' };

type MobileConfigShape = {
  defaultServerUrl: string;
  androidHttpOrigin: string;
  saasApiUrl?: string;
};

const typedConfig = mobileConfig as MobileConfigShape;
export const ANDROID_NAS_ORIGIN = typedConfig.androidHttpOrigin;
export const DEFAULT_SERVER_URL = typedConfig.defaultServerUrl;
export const SAAS_API_URL = typedConfig.saasApiUrl || 'https://tmate.cloud';

export const isNativeApp = () => harmony || Capacitor.isNativePlatform();
export const isAndroidApp = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
export const isIosApp = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

function isLoopbackHost(hostname: string) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

// Use the native networking stack, not globally relaxed WebView mixed content.
// Cleartext access is restricted again by Android's network security config.
export async function nativeJsonResponse(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  request: (options: HttpOptions) => Promise<HttpResponse> = (options) =>
    CapacitorHttp.get(options),
  allowedOrigin = ANDROID_NAS_ORIGIN,
): Promise<Response> {
  const target = new URL(url);
  if (
    !allowedOrigin ||
    target.origin !== allowedOrigin ||
    !target.pathname.startsWith('/api/') ||
    target.username ||
    target.password ||
    target.hash
  )
    throw new Error('原生局域网连接仅允许已配置的 TMate 数据接口');
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  let abort: () => void = () => {};
  try {
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => reject(new DOMException('Aborted', 'AbortError'));
      signal.addEventListener('abort', abort, { once: true });
    });
    const result = await Promise.race([
      request({
        url,
        headers,
        connectTimeout: 10000,
        readTimeout: 15000,
        disableRedirects: true,
        responseType: 'json',
      }),
      cancelled,
    ]);
    if (
      (result.status >= 300 && result.status < 400) ||
      new URL(result.url).origin !== target.origin
    )
      throw new Error('数据服务发生重定向，已停止连接');
    return new Response(
      typeof result.data === 'string'
        ? result.data
        : JSON.stringify(result.data),
      {
        status: result.status,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('无法连接 TMate，请检查家庭 Wi-Fi 和服务地址');
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

export type NativeRequestOptions = {
  url: string;
  method?: 'GET' | 'POST' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  responseType?: 'json' | 'text';
  connectTimeout?: number;
  readTimeout?: number;
};

// General native HTTP transport for Android/iOS Capacitor apps.
// Bypasses WebView CORS restrictions when directly querying a user's Grafana,
// AMap Web API, or SaaS API while enforcing strict HTTPS/redirect safety.
export async function nativeHttpRequest(
  options: NativeRequestOptions,
  signal: AbortSignal,
  request: (httpOptions: HttpOptions) => Promise<HttpResponse> = (
    httpOptions,
  ) =>
    harmony
      ? harmonyRequest(httpOptions, signal)
      : CapacitorHttp.request(httpOptions),
  allowedHttpOrigin = ANDROID_NAS_ORIGIN,
): Promise<Response> {
  const target = new URL(options.url);
  if (target.username || target.password || target.hash)
    throw new Error('请求地址不能包含凭据或锚点');
  if (harmony && target.protocol !== 'https:') throw new Error(harmonyHttpsMessage);
  const httpAllowed =
    target.protocol === 'https:' ||
    (target.protocol === 'http:' &&
      (isLoopbackHost(target.hostname) ||
        (!!allowedHttpOrigin && target.origin === allowedHttpOrigin)));
  if (!httpAllowed)
    throw new Error('请使用 HTTPS；明文 HTTP 仅允许本机或已配置的局域网地址');
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  let abort: () => void = () => {};
  try {
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => reject(new DOMException('Aborted', 'AbortError'));
      signal.addEventListener('abort', abort, { once: true });
    });
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { ...options.headers };
    if (options.body !== undefined && !headers['Content-Type'])
      headers['Content-Type'] = 'application/json';
    const result = await Promise.race([
      request({
        url: options.url,
        method,
        headers,
        data: options.body,
        connectTimeout: options.connectTimeout ?? 10000,
        readTimeout: options.readTimeout ?? 20000,
        disableRedirects: true,
        responseType: options.responseType ?? 'json',
      }),
      cancelled,
    ]);
    if (result.status >= 300 && result.status < 400)
      throw new Error('目标服务发生重定向，请检查地址路径或登录状态');
    if (result.url) {
      try {
        if (new URL(result.url).origin !== target.origin)
          throw new Error('目标服务发生跨站重定向，已停止连接');
      } catch (e) {
        if (e instanceof Error && e.message.includes('重定向')) throw e;
      }
    }
    const contentType =
      result.headers?.['content-type'] ||
      result.headers?.['Content-Type'] ||
      (options.responseType === 'text' ? 'text/plain' : 'application/json');
    const serialized =
      typeof result.data === 'string'
        ? result.data
        : result.data == null
          ? ''
          : JSON.stringify(result.data);
    return new Response(
      [204, 205, 304].includes(result.status) ? null : serialized,
      {
        status: result.status,
        headers: { 'Content-Type': contentType },
      },
    );
  } catch (error) {
    if (signal.aborted) throw error;
    if (
      error instanceof Error &&
      (error.message.includes('重定向') ||
        error.message.includes('HTTPS') ||
        error.message.includes('凭据'))
    )
      throw error;
    throw new Error('网络请求失败，请检查地址、网络或证书设置');
  } finally {
    signal.removeEventListener('abort', abort);
  }
}
