// Open client contract for TMate multi-tenant SaaS backends.
// Contains no proprietary server logic, secrets, or hardcoded private endpoints.
// See docs/saas-protocol.md for the HTTP specification that closed-source SaaS
// deployments implement.

import { LocalizedError } from './localized-errors.ts';
import { isNativeApp, nativeHttpRequest } from './native-transport.ts';

export type SaasAccount = {
  email?: string;
  name?: string;
  plan?: string;
  tenantId?: string;
};

export type SaasLoginResult = {
  accessToken: string;
  account: SaasAccount;
};

async function saasFetch(
  url: string,
  options: {
    method: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: unknown;
  },
  signal: AbortSignal,
): Promise<Response> {
  if (isNativeApp()) {
    return nativeHttpRequest(
      {
        url,
        method: options.method,
        headers: options.headers,
        body: options.body,
        responseType: 'json',
      },
      signal,
    );
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  return fetch(url, {
    method: options.method,
    headers,
    body,
    signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  });
}

export async function saasLogin(
  params: { base: string; account: string; password: string },
  signal?: AbortSignal,
): Promise<SaasLoginResult> {
  const controller = new AbortController();
  const forward = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', forward, { once: true });
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await saasFetch(
      `${params.base}/api/auth/login`,
      {
        method: 'POST',
        body: {
          account: params.account.trim(),
          email: params.account.trim(),
          password: params.password,
        },
      },
      controller.signal,
    ).catch((error: unknown) => {
      if (controller.signal.aborted) throw error;
      throw new Error('无法连接 TMate 云服务，请检查服务地址和网络', {
        cause: error,
      });
    });
    const data = (await response.json().catch((error: unknown) => {
      if (controller.signal.aborted) throw error;
      return null;
    })) as {
      accessToken?: unknown;
      token?: unknown;
      error?: unknown;
      user?: {
        email?: unknown;
        name?: unknown;
        plan?: unknown;
        tenantId?: unknown;
      };
    } | null;
    if (!response.ok) {
      if (response.status === 401) {
        const message = typeof data?.error === 'string' ? data.error : '';
        const detail = message.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim();
        const generic = [
          '账号或密码错误',
          '云服务账号或密码错误',
          '账号不存在',
        ];
        const customDetail =
          detail &&
          !generic.includes(detail) &&
          !(params.password && message.includes(params.password))
            ? `：${detail.slice(0, 180)}`
            : '';
        throw new LocalizedError('saasLoginCredentials', customDetail);
      }
      if (response.status === 403)
        throw new Error('当前账号访问权限已失效或无权访问');
      if (response.status === 404)
        throw new Error('该地址未启用 TMate 云服务登录接口');
      if (response.status === 429) throw new Error('请求较多，请稍后刷新');
      throw new LocalizedError('saasLoginHttp', response.status);
    }
    const accessToken =
      typeof data?.accessToken === 'string'
        ? data.accessToken.trim()
        : typeof data?.token === 'string'
          ? data.token.trim()
          : '';
    if (!accessToken) throw new Error('云服务未返回有效的访问令牌');
    return {
      accessToken,
      account: {
        email:
          typeof data?.user?.email === 'string'
            ? data.user.email
            : params.account.trim(),
        name: typeof data?.user?.name === 'string' ? data.user.name : undefined,
        plan: typeof data?.user?.plan === 'string' ? data.user.plan : undefined,
        tenantId:
          typeof data?.user?.tenantId === 'string'
            ? data.user.tenantId
            : undefined,
      },
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted)
      throw new Error('云服务连接超时，请检查网络');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forward);
  }
}

export async function saasLogout(base: string, token: string): Promise<void> {
  if (!base || !token) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    await saasFetch(
      `${base}/api/auth/logout`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      },
      controller.signal,
    );
  } catch {
    // Best-effort logout; always clear local session even if offline.
  } finally {
    clearTimeout(timer);
  }
}
