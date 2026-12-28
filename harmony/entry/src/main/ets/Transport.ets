import { asset } from '@kit.AssetStoreKit';
import { rcp } from '@kit.RemoteCommunicationKit';
import { util, url } from '@kit.ArkTS';

import type { MapRect } from './TripMap';

interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface Message {
  mapId: number;
  points: Coordinate[];
  rect: MapRect;
  command: string;
  action: string;
  id: number;
  requestId: number;
  language: string;
  tab: string;
  labels: string[];
  detail: boolean;
  locked: boolean;
  method: string;
  url: string;
  authorization: string;
  body: string;
}

export function decode(bytes: Uint8Array): string {
  return util.TextDecoder.create('utf-8').decodeToString(bytes);
}

// Stored separately from ArkWeb DOM preferences, accessible only on an unlocked device.
export function credentials(operation: string, value: string): string {
  const encoder = new util.TextEncoder();
  const attrs: asset.AssetMap = new Map();
  attrs.set(asset.Tag.ALIAS, encoder.encodeInto('tmate-connection-v1'));
  try {
    if (operation === 'read') {
      attrs.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
      const records = asset.querySync(attrs);
      return records.length ? decode(records[0].get(asset.Tag.SECRET) as Uint8Array) : '';
    }
    if (operation === 'remove') {
      asset.removeSync(attrs);
      return 'ok';
    }
    if (operation === 'write' && value.length > 0) {
      attrs.set(asset.Tag.SECRET, encoder.encodeInto(value));
      attrs.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_UNLOCKED);
      attrs.set(asset.Tag.CONFLICT_RESOLUTION, asset.ConflictResolution.OVERWRITE);
      asset.addSync(attrs);
      return 'ok';
    }
  } catch {
    return '';
  }
  return '';
}

function allowed(message: Message): boolean {
  let target: url.URL;
  try {
    target = url.URL.parseURL(message.url);
  } catch {
    return false;
  }
  if (target.protocol !== 'https:' || !target.hostname || target.username || target.password || target.hash ||
    /[\r\n]/.test(message.authorization)) {
    return false;
  }
  const path = target.pathname;
  if (target.hostname === 'restapi.amap.com') {
    return message.method === 'GET' && target.host === 'restapi.amap.com' &&
      path === '/v3/geocode/regeo' && !message.authorization && !message.body;
  }
  if (message.method === 'GET') {
    return /\/api\/(frontend\/settings|datasources|cars(\/\d+\/(dashboard|drives(\/\d+\/(track|detail|map))?|charges(\/\d+\/curve)?))?)$/.test(path);
  }
  return message.method === 'POST' && /\/api\/(auth\/(login|logout)|ds\/query)$/.test(path);
}

interface Reply {
  status: number;
  url: string;
  data: string;
  headers: Record<string, string>;
}

export class Transport {
  private sessions: Map<number, rcp.Session> = new Map();

  cancel(id: number): void {
    const session = this.sessions.get(id);
    if (session) {
      this.sessions.delete(id);
      session.close();
    }
  }

  close(): void {
    this.sessions.forEach((_session: rcp.Session, id: number) => this.cancel(id));
  }

  async request(message: Message): Promise<string> {
    if (!allowed(message) || this.sessions.has(message.id)) {
      throw new Error('Invalid request');
    }
    const headers: rcp.RequestHeaders = { 'Accept': 'application/json' };
    if (message.authorization) {
      headers['Authorization'] = message.authorization;
    }
    if (message.body) {
      headers['Content-Type'] = 'application/json';
    }
    const request = new rcp.Request(message.url, message.method, headers, message.body || undefined);
    try {
      const session = rcp.createSession({
        requestConfiguration: {
          transfer: { autoRedirect: false, timeout: { connectMs: 10000, transferMs: 20000 } }
        }
      });
      this.sessions.set(message.id, session);
      const response = await session.fetch(request);
      const result: Reply = {
        status: response.statusCode,
        url: message.url,
        data: response.toString() ?? '',
        headers: { 'content-type': String(response.headers['content-type'] ?? 'application/json') }
      };
      return JSON.stringify(result);
    } catch {
      throw new Error('Network request failed');
    } finally {
      this.cancel(message.id);
    }
  }
}
