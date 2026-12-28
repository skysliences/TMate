// Only the bundled ArkWeb page receives this proxy. Requests time out if the
// ability is destroyed or the native side cannot reply.
import type { HttpOptions, HttpResponse } from '@capacitor/core';

import { harmonyHttpsMessage } from './harmony-distribution.ts';

type HarmonyProxy = {
  send(message: string): void;
  credentials(operation: string, value: string): string;
};
declare global {
  interface Window {
    tmateHarmony?: HarmonyProxy;
    tmateReply?: (id: number, ok: boolean, data: string) => void;
  }
}

export function harmonyNotify(action: string, payload: object = {}, id = 0) {
  if (!window.tmateHarmony) throw new Error('HarmonyOS bridge unavailable');
  window.tmateHarmony.send(JSON.stringify({ id, action, ...payload }));
}

let nextRequest = 0;
const pending = new Map<number, (ok: boolean, data: string) => void>();

export function harmonyCall<T>(
  action: string,
  payload: object,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted)
      return reject(new DOMException('Aborted', 'AbortError'));
    const id = ++nextRequest;
    window.tmateReply = (key, ok, data) => pending.get(key)?.(ok, data);
    const cancel = () => {
      finish(false, 'Cancelled');
      if (window.tmateHarmony) harmonyNotify('cancel', { requestId: id });
    };
    const timer = window.setTimeout(
      cancel,
      action === 'vehicle' ? 120000 : 35000,
    );
    function finish(ok: boolean, data: string) {
      clearTimeout(timer);
      pending.delete(id);
      signal?.removeEventListener('abort', cancel);
      if (!ok) return reject(new Error(data));
      try {
        resolve(JSON.parse(data) as T);
      } catch (error) {
        reject(error);
      }
    }
    pending.set(id, finish);
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      harmonyNotify(action, payload, id);
    } catch {
      finish(false, 'HarmonyOS bridge unavailable');
    }
  });
}

export function harmonyRequest(options: HttpOptions, signal: AbortSignal) {
  const url = new URL(options.url);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash)
    throw new Error(harmonyHttpsMessage);
  return harmonyCall<HttpResponse>(
    'http',
    {
      url: url.href,
      method: options.method ?? 'GET',
      authorization: options.headers?.Authorization ?? '',
      body: options.data === undefined ? '' : JSON.stringify(options.data),
    },
    signal,
  );
}

export function harmonyCredentials(
  operation: 'read' | 'write' | 'remove',
  value = '',
) {
  const bridge = window.tmateHarmony;
  if (!bridge) throw new Error('HarmonyOS bridge unavailable');
  return bridge.credentials(operation, value);
}
