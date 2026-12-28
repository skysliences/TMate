// Optional on-device persistence for mobile / personal client connections
// (Grafana direct mode or TMate SaaS token). Users explicitly opt in to save
// credentials on their device and can clear them at any time by disconnecting.

import { harmony } from './harmony-distribution.ts';
import { harmonyCredentials } from './harmony-bridge.ts';
import type { Connection } from './api.ts';
import type { GrafanaAuth, GrafanaDatasourceInfo } from './grafana.ts';
import type { SaasAccount } from './saas.ts';

const STORAGE_KEY = 'tmate-saved-connection-v1';

type SavedGrafanaPayload = {
  mode: 'grafana';
  base: string;
  auth: GrafanaAuth;
  datasource?: GrafanaDatasourceInfo;
};

type SavedSaasPayload = {
  mode: 'saas';
  base: string;
  key: string;
  account?: SaasAccount;
};

export type SavedConnectionPayload = SavedGrafanaPayload | SavedSaasPayload;

function isValidGrafanaAuth(value: unknown): value is GrafanaAuth {
  if (!value || typeof value !== 'object') return false;
  const auth = value as Record<string, unknown>;
  if (auth.type === 'none') return true;
  if (auth.type === 'token') return typeof auth.token === 'string';
  if (auth.type === 'basic')
    return (
      typeof auth.username === 'string' && typeof auth.password === 'string'
    );
  return false;
}

export function loadSavedConnection(): Connection | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = harmony
      ? harmonyCredentials('read')
      : window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      parsed.mode === 'grafana' &&
      typeof parsed.base === 'string' &&
      parsed.base &&
      isValidGrafanaAuth(parsed.auth)
    ) {
      const ds = parsed.datasource as GrafanaDatasourceInfo | undefined;
      return {
        mode: 'grafana',
        base: parsed.base,
        key: '',
        session: Date.now(),
        grafana: {
          auth: parsed.auth,
          datasource:
            ds && typeof ds.uid === 'string' && typeof ds.type === 'string'
              ? {
                  uid: ds.uid,
                  name: typeof ds.name === 'string' ? ds.name : ds.uid,
                  type: ds.type,
                  id: typeof ds.id === 'number' ? ds.id : undefined,
                }
              : undefined,
        },
      };
    }
    if (
      parsed.mode === 'saas' &&
      typeof parsed.base === 'string' &&
      parsed.base &&
      typeof parsed.key === 'string' &&
      parsed.key
    ) {
      const account =
        parsed.account && typeof parsed.account === 'object'
          ? (parsed.account as SaasAccount)
          : undefined;
      return {
        mode: 'saas',
        base: parsed.base,
        key: parsed.key,
        session: Date.now(),
        account,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveConnectionToDevice(connection: Connection): boolean {
  if (typeof window === 'undefined') return false;
  let payload: SavedConnectionPayload | null = null;
  if (connection.mode === 'grafana' && connection.grafana) {
    payload = {
      mode: 'grafana',
      base: connection.base,
      auth: connection.grafana.auth,
      datasource: connection.grafana.datasource,
    };
  } else if (connection.mode === 'saas' && connection.key) {
    payload = {
      mode: 'saas',
      base: connection.base,
      key: connection.key,
      account: connection.account,
    };
  }
  if (!payload) return false;
  try {
    if (harmony)
      return harmonyCredentials('write', JSON.stringify(payload)) === 'ok';
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedConnection(): void {
  if (typeof window === 'undefined') return;
  try {
    if (harmony) harmonyCredentials('remove');
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
