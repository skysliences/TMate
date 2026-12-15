// Direct read-only Grafana client for TeslaMate PostgreSQL datasources.
// Runs entirely on-device (native CapacitorHttp on Android/iOS to bypass CORS,
// or standard fetch in browser environments where CORS is permitted).
// Never writes to TeslaMate and never reads Tesla account token tables.

import type { CarInfo, Charge, Dashboard, Drive, TrackPoint } from './data.ts';
import type { DriveDetailData } from './drive-detail.ts';
import { LocalizedError } from './localized-errors.ts';
import { isNativeApp, nativeHttpRequest } from './native-transport.ts';
import {
  buildDriveDetail,
  getPeriod,
  mergeDatabaseStatus,
  normalizeRecord,
  numberOrNull,
  positiveInt,
  recordedAt,
} from './teslamate-domain.ts';

export type GrafanaAuth =
  | { type: 'token'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'none' };

export type GrafanaDatasourceInfo = {
  uid: string;
  name: string;
  type: string;
  id?: number;
};

export type GrafanaConfig = {
  base: string;
  auth: GrafanaAuth;
  datasource?: GrafanaDatasourceInfo;
};

export type GrafanaFetch = (
  url: string,
  options: {
    method: 'GET' | 'POST';
    headers: Record<string, string>;
    body?: unknown;
  },
  signal: AbortSignal,
) => Promise<Response>;

const MAX_POWER_INTERVAL_SECONDS = 5;
const RATED_ENERGY_SQL = `CASE WHEN c.efficiency > 0 THEN
  (d.start_rated_range_km - d.end_rated_range_km) * c.efficiency END`;

function drivePowerSql(missingRatedOnly = false) {
  return `WITH samples AS (
      SELECT p.date, p.id, (to_jsonb(p)->>'power')::numeric AS power
      FROM positions p WHERE p.drive_id=d.id AND p.car_id=d.car_id
        AND p.date BETWEEN d.start_date AND d.end_date
        ${missingRatedOnly ? `AND (${RATED_ENERGY_SQL}) IS NULL` : ''}
    ), intervals AS (
      SELECT power, lag(power) OVER w AS previous,
        extract(epoch FROM date - lag(date) OVER w) AS dt
      FROM samples WINDOW w AS (ORDER BY date,id)
    ), valid AS (
      SELECT *, dt > 0 AND dt <= ${MAX_POWER_INTERVAL_SECONDS} AND power IS NOT NULL AND previous IS NOT NULL AS usable
      FROM intervals
    ) SELECT count(power) AS samples, count(*) FILTER (WHERE usable) AS intervals,
      sum(dt) FILTER (WHERE usable) AS seconds,
      sum((power + previous) * dt / 7200) FILTER (WHERE usable) AS power_net,
      sum(CASE
        WHEN power <= 0 AND previous <= 0 THEN -(power + previous) * dt / 7200
        WHEN previous < 0 AND power > 0 THEN previous * previous / (power - previous) * dt / 7200
        WHEN power < 0 AND previous > 0 THEN power * power / (previous - power) * dt / 7200
        ELSE 0 END) FILTER (WHERE usable) AS recovered
    FROM valid`;
}

const placeExpr = (g: string, a: string, p: string) =>
  `jsonb_build_object('geofence', ${g}.name, 'address', to_jsonb(${a}), 'point',
    jsonb_build_object('latitude', coalesce(${p}.latitude, (to_jsonb(${a})->>'latitude')::numeric),
      'longitude', coalesce(${p}.longitude, (to_jsonb(${a})->>'longitude')::numeric)))`;

const wheels = ['fl', 'fr', 'rl', 'rr'] as const;

// All timestamp columns are converted explicitly via AT TIME ZONE 'UTC' so results
// remain identical regardless of the PostgreSQL session timezone configured in Grafana.
export const GRAFANA_SQL = {
  cars: `SELECT id, coalesce(nullif(name, ''), '我的车辆') AS name,
  coalesce(model, '') AS model, coalesce(marketing_name, trim_badging, '') AS trim
  FROM cars ORDER BY display_priority NULLS LAST, id`,

  drives: `SELECT d.id, d.start_date AT TIME ZONE 'UTC' AS date, ${placeExpr('sg', 'sa', 'sp')} AS start,
  ${placeExpr('eg', 'ea', 'ep')} AS "end", d.distance, d.duration_min AS duration,
  (d.start_rated_range_km - d.end_rated_range_km) * c.efficiency AS energy,
  d.speed_max AS "speedMax"
  FROM drives d JOIN cars c ON c.id=d.car_id
  LEFT JOIN positions sp ON sp.id=(to_jsonb(d)->>'start_position_id')::bigint
  LEFT JOIN positions ep ON ep.id=(to_jsonb(d)->>'end_position_id')::bigint
  LEFT JOIN addresses sa ON sa.id=d.start_address_id LEFT JOIN addresses ea ON ea.id=d.end_address_id
  LEFT JOIN geofences sg ON sg.id=d.start_geofence_id LEFT JOIN geofences eg ON eg.id=d.end_geofence_id
  WHERE d.car_id=$1 AND d.start_date >= $2 AND d.end_date IS NOT NULL AND d.distance > 0
  ORDER BY d.start_date DESC, d.id DESC LIMIT $3 OFFSET $4`,

  charges: `SELECT cp.id, cp.start_date AT TIME ZONE 'UTC' AS date, ${placeExpr('g', 'a', 'p')} AS location,
  cp.charge_energy_added AS energy, cp.charge_energy_used AS used, cp.cost,
  cp.start_battery_level AS "startBattery", cp.end_battery_level AS "endBattery", cp.duration_min AS duration
  FROM charging_processes cp LEFT JOIN addresses a ON a.id=cp.address_id
  LEFT JOIN positions p ON p.id=(to_jsonb(cp)->>'position_id')::bigint
  LEFT JOIN geofences g ON g.id=cp.geofence_id
  WHERE cp.car_id=$1 AND cp.start_date >= $2 AND cp.end_date IS NOT NULL
  ORDER BY cp.start_date DESC, cp.id DESC LIMIT $3 OFFSET $4`,

  driveTotals: `WITH estimates AS (
  SELECT d.distance, ${RATED_ENERGY_SQL} AS rated_net,
    CASE WHEN extract(epoch FROM d.end_date-d.start_date)>0 AND r.intervals>0
      AND abs(extract(epoch FROM d.end_date-d.start_date)-r.seconds)<=0.001
      THEN r.power_net END AS power_net
  FROM drives d JOIN cars c ON c.id=d.car_id
  LEFT JOIN LATERAL (${drivePowerSql(true)}) r ON true
  WHERE d.car_id=$1 AND d.start_date >= $2 AND d.end_date IS NOT NULL AND d.distance > 0
    AND d.start_date <= $3 AND d.end_date <= $3
) SELECT coalesce(sum(distance),0) AS distance, count(*) AS "driveCount",
  sum(coalesce(rated_net,power_net)) / nullif(sum(distance) FILTER (WHERE coalesce(rated_net,power_net) IS NOT NULL),0) * 100 AS consumption,
  count(*) FILTER (WHERE coalesce(rated_net,power_net) IS NOT NULL) AS "consumptionDriveCount",
  coalesce(sum(distance) FILTER (WHERE coalesce(rated_net,power_net) IS NOT NULL),0) AS "consumptionDistance",
  count(*) FILTER (WHERE coalesce(rated_net,power_net) IS NULL) AS "consumptionExcludedDriveCount",
  count(*) FILTER (WHERE rated_net IS NULL AND power_net IS NOT NULL) AS "powerEstimatedDriveCount"
  FROM estimates`,

  recentDriving: `SELECT count(*) AS "driveCount", coalesce(sum(distance),0) AS distance
  FROM drives WHERE car_id=$1 AND start_date >= $2 AND start_date <= $3
  AND end_date IS NOT NULL AND end_date <= $3 AND distance > 0`,

  chargeTotals: `SELECT coalesce(sum(charge_energy_added),0) AS energy,
  count(*) AS "chargeCount", coalesce(sum(cost),0) AS cost,
  count(*) FILTER (WHERE cost IS NULL) AS "missingCosts",
  coalesce(sum(CASE WHEN charge_energy_used >= 0 THEN charge_energy_used WHEN charge_energy_added >= 0 THEN charge_energy_added ELSE NULL END) FILTER (WHERE cost IS NULL),0) AS "missingCostEnergy",
  count(*) FILTER (WHERE cost IS NULL AND (CASE WHEN charge_energy_used >= 0 THEN charge_energy_used WHEN charge_energy_added >= 0 THEN charge_energy_added ELSE NULL END) IS NOT NULL) AS "estimableCosts"
  FROM charging_processes WHERE car_id=$1 AND start_date >= $2 AND end_date IS NOT NULL`,

  daily: `SELECT to_char((start_date AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Shanghai','YYYY-MM-DD') AS date,
  sum(distance) AS distance FROM drives WHERE car_id=$1 AND start_date >= $2
  AND end_date IS NOT NULL AND distance > 0 GROUP BY 1 ORDER BY 1`,

  position: `SELECT date AT TIME ZONE 'UTC' AS date, battery_level AS battery,
  rated_battery_range_km AS range, odometer, inside_temp AS "insideTemp", outside_temp AS "outsideTemp"
  FROM positions WHERE car_id=$1 ORDER BY date DESC LIMIT 1`,

  telemetry: `SELECT loc.latitude, loc.longitude, loc.date AT TIME ZONE 'UTC' AS "locationDate",
  ${wheels.map((wheel) => `${wheel}.value AS tpms_pressure_${wheel}, ${wheel}.date AT TIME ZONE 'UTC' AS tpms_pressure_${wheel}_date`).join(', ')}
  FROM (SELECT 1) anchor
  LEFT JOIN LATERAL (
    SELECT latitude, longitude, date FROM positions WHERE car_id=$1
    AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180
    ORDER BY date DESC, id DESC LIMIT 1
  ) loc ON true
  ${wheels
    .map(
      (wheel) => `LEFT JOIN LATERAL (
    SELECT (to_jsonb(p)->>'tpms_pressure_${wheel}')::numeric AS value, p.date
    FROM positions p WHERE p.car_id=$1
    AND (to_jsonb(p)->>'tpms_pressure_${wheel}')::numeric BETWEEN 0 AND 10
    ORDER BY p.date DESC, p.id DESC LIMIT 1
  ) ${wheel} ON true`,
    )
    .join('\n')}`,

  latestCharge: `SELECT ch.date AT TIME ZONE 'UTC' AS date, ch.battery_level AS battery, ch.rated_battery_range_km AS range
  FROM charging_processes cp JOIN LATERAL
  (SELECT date,battery_level,rated_battery_range_km FROM charges WHERE charging_process_id=cp.id ORDER BY date DESC LIMIT 1) ch ON true
  WHERE cp.id=(SELECT id FROM charging_processes WHERE car_id=$1 ORDER BY start_date DESC LIMIT 1)`,

  state: `SELECT state::text AS state, start_date AT TIME ZONE 'UTC' AS date FROM states WHERE car_id=$1 ORDER BY start_date DESC LIMIT 1`,

  battery: `SELECT to_char((start_date AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Shanghai','YYYY-MM-DD') AS date,
  avg(end_rated_range_km * 100.0 / nullif(end_battery_level,0)) AS range
  FROM charging_processes WHERE car_id=$1 AND start_date >= $2 AND end_date IS NOT NULL
  AND end_battery_level >= 50 AND end_rated_range_km > 0 GROUP BY 1 ORDER BY 1`,

  software: `SELECT version, end_date AT TIME ZONE 'UTC' AS "recordedAt" FROM updates
  WHERE car_id=$1 AND end_date IS NOT NULL AND trim(version)<>''
  ORDER BY end_date DESC, id DESC LIMIT 1`,

  track: `WITH track AS (
  SELECT p.latitude, p.longitude, p.speed, p.battery_level AS battery, p.date AT TIME ZONE 'UTC' AS date,
    row_number() OVER (ORDER BY p.date,p.id) AS n, count(*) OVER () AS total
  FROM positions p JOIN drives d ON d.id=p.drive_id
  WHERE d.car_id=$1 AND d.id=$2 AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
) SELECT latitude,longitude,speed,battery,date FROM track
  WHERE n=1 OR n=total OR mod(n, greatest(1,ceil(total / 2500.0)::bigint))=0 ORDER BY n`,

  curve: `WITH curve AS (
  SELECT ch.date AT TIME ZONE 'UTC' AS date, ch.charger_power AS power, ch.battery_level AS battery,
    row_number() OVER (ORDER BY ch.date,ch.id) AS n, count(*) OVER () AS total
  FROM charges ch JOIN charging_processes cp ON cp.id=ch.charging_process_id WHERE cp.car_id=$1 AND cp.id=$2
) SELECT date,power,battery FROM curve
  WHERE n=1 OR n=total OR mod(n,greatest(1,ceil(total / 1000.0)::bigint))=0 ORDER BY n`,

  driveEnergy: `SELECT d.distance, c.efficiency AS coefficient,
  ${RATED_ENERGY_SQL} AS net,
  extract(epoch FROM d.end_date - d.start_date) AS duration,
  r.samples, r.intervals, r.seconds, r.recovered, r.power_net
  FROM drives d JOIN cars c ON c.id=d.car_id
  LEFT JOIN LATERAL (${drivePowerSql()}) r ON true
  WHERE d.car_id=$1 AND d.id=$2 AND d.end_date IS NOT NULL`,

  driveBattery: `WITH samples AS (
  SELECT p.id, p.date, v.key, v.value FROM positions p
  JOIN drives d ON d.id=p.drive_id AND d.car_id=p.car_id
  CROSS JOIN LATERAL (VALUES
    ('battery', p.battery_level::numeric, 100),
    ('usableBattery', (to_jsonb(p)->>'usable_battery_level')::numeric, 100),
    ('ratedRange', p.rated_battery_range_km, 2000),
    ('estimatedRange', (to_jsonb(p)->>'est_battery_range_km')::numeric, 2000),
    ('heater', CASE to_jsonb(p)->>'battery_heater' WHEN 'true' THEN 1 WHEN 'false' THEN 0 END, 1)
  ) v(key,value,maximum)
  WHERE d.car_id=$1 AND d.id=$2 AND d.end_date IS NOT NULL
    AND p.date BETWEEN d.start_date AND d.end_date AND v.value BETWEEN 0 AND v.maximum
), ranked AS (
  SELECT *, row_number() OVER (PARTITION BY key ORDER BY date,id) AS n,
    count(*) OVER (PARTITION BY key) AS total FROM samples
) SELECT key, date AT TIME ZONE 'UTC' AS date, value, total FROM ranked
  WHERE n=1 OR n=total OR mod(n,greatest(1,ceil(total / 1000.0)::bigint))=0
  ORDER BY key,date,id`,
} as const;

const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

export function assertReadOnlySql(sql: string): string {
  const trimmed = sql.trim();
  if (!/^(?:SELECT|WITH)\b/i.test(trimmed))
    throw new Error('仅允许执行只读 SELECT 查询');
  if (trimmed.includes(';')) throw new Error('禁止执行多语句 SQL');
  if (/\b(?:FROM|JOIN)\s+(?:"?public"?\.)?"?tokens"?\b/i.test(trimmed))
    throw new Error('禁止访问 Tesla 令牌表');
  return trimmed;
}

export function bindSqlParams(
  template: string,
  params: readonly (number | string)[] = [],
): string {
  const bound = template.replace(/\$(\d+)\b/g, (_match, rawIndex: string) => {
    const index = Number(rawIndex) - 1;
    if (index < 0 || index >= params.length)
      throw new Error(`缺少 SQL 参数 $${rawIndex}`);
    const value = params[index];
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value) || value < 0)
        throw new Error('SQL 整数参数无效');
      return String(value);
    }
    if (typeof value === 'string' && ISO_UTC_RE.test(value))
      return `('${value}'::timestamptz AT TIME ZONE 'UTC')`;
    throw new Error('SQL 参数类型不受支持');
  });
  return assertReadOnlySql(bound);
}

function encodeBase64Utf8(value: string): string {
  if (typeof Buffer !== 'undefined')
    return Buffer.from(value, 'utf8').toString('base64');
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function buildGrafanaHeaders(auth: GrafanaAuth): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (auth.type === 'token') {
    const token = auth.token.trim();
    if (token) headers.Authorization = `Bearer ${token}`;
  } else if (auth.type === 'basic') {
    headers.Authorization = `Basic ${encodeBase64Utf8(`${auth.username}:${auth.password}`)}`;
  }
  return headers;
}

async function defaultGrafanaFetch(
  url: string,
  options: {
    method: 'GET' | 'POST';
    headers: Record<string, string>;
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
  const headers: Record<string, string> = { ...options.headers };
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

type RawDatasourceEntry = {
  id?: unknown;
  uid?: unknown;
  name?: unknown;
  type?: unknown;
  isDefault?: unknown;
  meta?: { id?: unknown };
};

function isPostgresType(type: string) {
  const lower = type.toLowerCase();
  return (
    lower === 'grafana-postgresql-datasource' ||
    lower === 'postgres' ||
    lower.includes('postgres')
  );
}

export function pickTeslaMateDatasource(
  entries: RawDatasourceEntry[],
  preferredUid = '',
): GrafanaDatasourceInfo | null {
  const candidates: (GrafanaDatasourceInfo & { isDefault: boolean })[] = [];
  for (const entry of entries) {
    const type =
      typeof entry.type === 'string'
        ? entry.type
        : typeof entry.meta?.id === 'string'
          ? entry.meta.id
          : '';
    const uid = typeof entry.uid === 'string' ? entry.uid.trim() : '';
    const id = typeof entry.id === 'number' ? entry.id : undefined;
    const name = typeof entry.name === 'string' ? entry.name.trim() : uid;
    if (!uid && id === undefined) continue;
    if (preferredUid && uid === preferredUid.trim()) {
      return {
        uid,
        name: name || preferredUid.trim(),
        type: type || 'grafana-postgresql-datasource',
        id,
      };
    }
    if (!isPostgresType(type)) continue;
    candidates.push({
      uid,
      name: name || 'TeslaMate',
      type,
      id,
      isDefault: entry.isDefault === true,
    });
  }
  if (!candidates.length) return null;
  const named = candidates.find((item) => /teslamate/i.test(item.name));
  if (named) return { uid: named.uid, name: named.name, type: named.type, id: named.id };
  const fallback = candidates.find((item) => item.isDefault) ?? candidates[0];
  return {
    uid: fallback.uid,
    name: fallback.name,
    type: fallback.type,
    id: fallback.id,
  };
}

function translateGrafanaHttpError(status: number, bodyText: string): Error {
  if (status === 401)
    return new Error('Grafana 认证失败，请检查账号密码或 Service Account Token');
  if (status === 403)
    return new Error('Grafana 账号缺少数据源查询权限，请检查角色设置');
  if (status === 404)
    return new Error('未找到 Grafana 接口，请确认地址及反代子路径是否正确');
  if (status === 429) return new Error('Grafana 请求过于频繁，请稍后重试');
  if (/invalid username or password/i.test(bodyText))
    return new Error('Grafana 用户名或密码错误');
  return new LocalizedError('grafanaHttp', status);
}

function isNetworkOrCorsError(error: unknown): boolean {
  return error instanceof TypeError;
}

export async function discoverGrafanaDatasource(
  config: GrafanaConfig,
  signal: AbortSignal,
  preferredUid = '',
  fetcher: GrafanaFetch = defaultGrafanaFetch,
): Promise<GrafanaDatasourceInfo> {
  const headers = buildGrafanaHeaders(config.auth);
  const endpoints = [
    `${config.base}/api/frontend/settings`,
    `${config.base}/api/datasources`,
  ];
  let lastError: Error | null = null;
  for (const endpoint of endpoints) {
    let response: Response;
    try {
      response = await fetcher(endpoint, { method: 'GET', headers }, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      if (isNetworkOrCorsError(error))
        throw new Error(
          isNativeApp()
            ? '无法连接 Grafana，请检查地址、网络和 HTTPS 证书'
            : '浏览器无法直连该 Grafana（常见原因为跨域 CORS 限制），建议使用 TMate App 连接或在反向代理中开启 CORS',
        );
      throw error;
    }
    if (response.status === 401)
      throw translateGrafanaHttpError(401, await response.text().catch(() => ''));
    if (!response.ok) {
      lastError = translateGrafanaHttpError(
        response.status,
        await response.text().catch(() => ''),
      );
      continue;
    }
    const contentType = response.headers.get('content-type') || '';
    const textBody = await response.text();
    if (!contentType.includes('json') && /^\s*</.test(textBody)) {
      throw new Error('该地址返回了网页而非 Grafana API，请确认地址未重定向到登录页');
    }
    let payload: unknown;
    try {
      payload = JSON.parse(textBody);
    } catch {
      lastError = new Error('Grafana 返回的数据格式无法解析');
      continue;
    }
    let list: RawDatasourceEntry[] = [];
    if (Array.isArray(payload)) {
      list = payload as RawDatasourceEntry[];
    } else if (payload && typeof payload === 'object') {
      const dsMap = (payload as { datasources?: unknown }).datasources;
      if (dsMap && typeof dsMap === 'object' && !Array.isArray(dsMap)) {
        list = Object.values(dsMap as Record<string, RawDatasourceEntry>);
      }
    }
    const picked = pickTeslaMateDatasource(list, preferredUid);
    if (picked) return picked;
    if (preferredUid.trim()) {
      return {
        uid: preferredUid.trim(),
        name: preferredUid.trim(),
        type: 'grafana-postgresql-datasource',
      };
    }
    lastError = new Error(
      '已连上 Grafana，但未检测到 PostgreSQL（TeslaMate）数据源；如使用自定义数据源可在高级选项填写 UID',
    );
  }
  throw lastError ?? new Error('无法识别 Grafana 中的 TeslaMate 数据源');
}

type GrafanaField = { name?: string; type?: string };
type GrafanaFrame = {
  schema?: { fields?: GrafanaField[] };
  data?: { values?: unknown[][] };
};
type GrafanaLegacyTable = {
  columns?: { text?: string }[];
  rows?: unknown[][];
};
type GrafanaQueryEntryResult = {
  status?: number;
  error?: string;
  frames?: GrafanaFrame[];
  tables?: GrafanaLegacyTable[];
};

function decodeFrameValue(value: unknown, field: GrafanaField): unknown {
  if (value === null || value === undefined) return null;
  if (field.type === 'time' && typeof value === 'number' && Number.isFinite(value))
    return new Date(value).toISOString();
  return value;
}

export function parseGrafanaResult(
  result: GrafanaQueryEntryResult | undefined,
): Record<string, unknown>[] {
  if (!result) return [];
  if (typeof result.error === 'string' && result.error.trim()) {
    const detail = result.error.trim();
    throw new LocalizedError('grafanaQuery', detail, detail);
  }

  if (Array.isArray(result.frames) && result.frames.length > 0) {
    const rows: Record<string, unknown>[] = [];
    for (const frame of result.frames) {
      const fields = frame.schema?.fields ?? [];
      const columns = frame.data?.values ?? [];
      const rowCount = columns[0]?.length ?? 0;
      for (let i = 0; i < rowCount; i++) {
        const row: Record<string, unknown> = {};
        for (let c = 0; c < fields.length; c++) {
          const field = fields[c];
          const name = field?.name ?? `col_${c}`;
          row[name] = decodeFrameValue(columns[c]?.[i], field);
        }
        rows.push(row);
      }
    }
    return rows;
  }

  if (Array.isArray(result.tables) && result.tables.length > 0) {
    const rows: Record<string, unknown>[] = [];
    for (const table of result.tables) {
      const columns = table.columns ?? [];
      for (const rawRow of table.rows ?? []) {
        const row: Record<string, unknown> = {};
        for (let c = 0; c < columns.length; c++) {
          const name = columns[c]?.text ?? `col_${c}`;
          row[name] = rawRow[c] ?? null;
        }
        rows.push(row);
      }
    }
    return rows;
  }

  return [];
}

export type GrafanaSqlQuerySpec = {
  refId: string;
  sql: string;
  params?: readonly (number | string)[];
};

export async function runGrafanaBatch(
  config: GrafanaConfig,
  queries: GrafanaSqlQuerySpec[],
  signal: AbortSignal,
  fetcher: GrafanaFetch = defaultGrafanaFetch,
): Promise<Record<string, Record<string, unknown>[]>> {
  const ds =
    config.datasource ?? (await discoverGrafanaDatasource(config, signal, '', fetcher));
  const payload = {
    from: 'now-1h',
    to: 'now',
    queries: queries.map((item) => ({
      refId: item.refId,
      datasource: ds.uid ? { uid: ds.uid, type: ds.type } : undefined,
      ...(ds.id !== undefined ? { datasourceId: ds.id } : {}),
      rawSql: bindSqlParams(item.sql, item.params),
      format: 'table',
      rawQuery: true,
    })),
  };

  let response: Response;
  try {
    response = await fetcher(
      `${config.base}/api/ds/query`,
      {
        method: 'POST',
        headers: buildGrafanaHeaders(config.auth),
        body: payload,
      },
      signal,
    );
  } catch (error) {
    if (signal.aborted) throw error;
    if (isNetworkOrCorsError(error))
      throw new Error(
        isNativeApp()
          ? '无法连接 Grafana，请检查地址、网络和 HTTPS 证书'
          : '浏览器被 CORS 拦截，建议使用 TMate App 直连 Grafana，或在反向代理中配置跨域头',
      );
    throw error;
  }

  const textBody = await response.text();
  if (!response.ok) {
    // Grafana sometimes returns HTTP 400 with per-refId SQL errors inside JSON.
    let parsed: {
      message?: string;
      results?: Record<string, GrafanaQueryEntryResult>;
    } | null;
    try {
      parsed = JSON.parse(textBody);
    } catch {
      throw translateGrafanaHttpError(response.status, textBody);
    }
    const firstRefError = parsed?.results
      ? Object.values(parsed.results).find((r) => typeof r?.error === 'string')?.error
      : undefined;
    const detail = firstRefError?.trim() || (
      typeof parsed?.message === 'string' ? parsed.message.trim() : ''
    );
    if (detail) {
      throw new LocalizedError('grafanaQuery', `${detail} (HTTP ${response.status})`, detail);
    }
    throw translateGrafanaHttpError(response.status, textBody);
  }

  let data: { results?: Record<string, GrafanaQueryEntryResult> };
  try {
    data = JSON.parse(textBody) as {
      results?: Record<string, GrafanaQueryEntryResult>;
    };
  } catch {
    throw new Error('Grafana 查询响应格式无效');
  }

  const output: Record<string, Record<string, unknown>[]> = {};
  for (const item of queries) {
    output[item.refId] = parseGrafanaResult(data.results?.[item.refId]);
  }
  return output;
}

export async function readGrafanaCars(
  config: GrafanaConfig,
  signal: AbortSignal,
  fetcher: GrafanaFetch = defaultGrafanaFetch,
): Promise<CarInfo[]> {
  const res = await runGrafanaBatch(
    config,
    [{ refId: 'cars', sql: GRAFANA_SQL.cars }],
    signal,
    fetcher,
  );
  return res.cars.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      id: Number(row.id),
      name: typeof row.name === 'string' && row.name ? row.name : '我的车辆',
      model: typeof row.model === 'string' ? row.model : '',
      trim: typeof row.trim === 'string' ? row.trim : '',
    };
  });
}

async function readGrafanaSoftware(
  config: GrafanaConfig,
  carId: number,
  signal: AbortSignal,
  fetcher: GrafanaFetch,
): Promise<{
  version?: string;
  recordedAt?: string | null;
  unavailable?: 'permission' | 'no-record' | 'no-table' | null;
}> {
  try {
    const res = await runGrafanaBatch(
      config,
      [{ refId: 'software', sql: GRAFANA_SQL.software, params: [carId] }],
      signal,
      fetcher,
    );
    const row = res.software[0];
    if (!row || typeof row.version !== 'string' || !row.version.trim())
      return { unavailable: 'no-record' };
    return {
      version: row.version.trim(),
      recordedAt: recordedAt(row.recordedAt),
    };
  } catch (error) {
    if (signal.aborted) throw error;
    const msg = error instanceof Error ? error.message : '';
    if (/permission denied|42501/i.test(msg)) return { unavailable: 'permission' };
    if (/relation .* does not exist|42P01/i.test(msg))
      return { unavailable: 'no-table' };
    return { unavailable: 'no-record' };
  }
}

function dateString(value: unknown): string {
  const iso = recordedAt(value);
  if (iso) return iso;
  return typeof value === 'string' ? value : '';
}

function dayString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export async function queryGrafanaEndpoint<T>(
  config: GrafanaConfig,
  path: string,
  signal: AbortSignal,
  fetcher: GrafanaFetch = defaultGrafanaFetch,
): Promise<T> {
  const url = new URL(path, 'https://tmate.local');
  const pathname = url.pathname;

  if (pathname === '/cars') {
    return { cars: await readGrafanaCars(config, signal, fetcher) } as T;
  }

  const match = pathname.match(
    /^\/cars\/(\d+)\/(dashboard|drives|charges)(?:\/(\d+)\/(track|curve|detail))?$/,
  );
  if (!match) throw new Error('Grafana 直连模式不支持该接口路径');

  const carId = positiveInt(match[1]);
  const mode = match[2];

  if (match[3]) {
    const recordId = positiveInt(match[3]);
    const kind = match[4];
    if (mode === 'drives' && kind === 'detail') {
      const res = await runGrafanaBatch(
        config,
        [
          { refId: 'energy', sql: GRAFANA_SQL.driveEnergy, params: [carId, recordId] },
          { refId: 'battery', sql: GRAFANA_SQL.driveBattery, params: [carId, recordId] },
        ],
        signal,
        fetcher,
      );
      const detail = buildDriveDetail(res.energy[0], res.battery);
      if (!detail) throw new Error('行程不存在或尚未结束');
      return detail as T;
    }
    if (mode === 'drives' && kind === 'track') {
      const res = await runGrafanaBatch(
        config,
        [{ refId: 'track', sql: GRAFANA_SQL.track, params: [carId, recordId] }],
        signal,
        fetcher,
      );
      const points: TrackPoint[] = res.track.map((raw) => {
        const row = normalizeRecord(raw);
        return {
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
          speed: numberOrNull(row.speed),
          battery: numberOrNull(row.battery),
          date: dateString(row.date),
        };
      });
      return { points } as T;
    }
    if (mode === 'charges' && kind === 'curve') {
      const res = await runGrafanaBatch(
        config,
        [{ refId: 'curve', sql: GRAFANA_SQL.curve, params: [carId, recordId] }],
        signal,
        fetcher,
      );
      const points = res.curve.map((raw) => {
        const row = normalizeRecord(raw);
        return {
          date: dateString(row.date),
          power: numberOrNull(row.power),
          battery: numberOrNull(row.battery),
        };
      });
      return { points } as T;
    }
    throw new Error('接口不存在');
  }

  const period = getPeriod(url.searchParams.get('days') || '30');
  const sinceIso = period.since.toISOString();
  const nowIso = period.now.toISOString();

  if (mode === 'drives' || mode === 'charges') {
    const offsetRaw = url.searchParams.get('offset') || '0';
    const offset = offsetRaw === '0' ? 0 : positiveInt(offsetRaw, 1000000);
    const limit = positiveInt(url.searchParams.get('limit') || '30', 100);
    const res = await runGrafanaBatch(
      config,
      [
        {
          refId: 'items',
          sql: mode === 'drives' ? GRAFANA_SQL.drives : GRAFANA_SQL.charges,
          params: [carId, sinceIso, limit + 1, offset],
        },
      ],
      signal,
      fetcher,
    );
    const rows = res.items.map((raw) => {
      const row = normalizeRecord(raw);
      return {
        ...row,
        date: dateString(row.date),
      };
    });
    return {
      items: rows.slice(0, limit),
      hasMore: rows.length > limit,
      nextOffset: offset + Math.min(rows.length, limit),
    } as T;
  }

  // Dashboard: batch all core queries in a single Grafana /api/ds/query round-trip,
  // while keeping optional `updates` (software version) isolated for graceful degradation.
  const recent30Since = getPeriod(30, period.now).since.toISOString();
  const [batch, software] = await Promise.all([
    runGrafanaBatch(
      config,
      [
        { refId: 'cars', sql: GRAFANA_SQL.cars },
        { refId: 'drives', sql: GRAFANA_SQL.drives, params: [carId, sinceIso, 50, 0] },
        { refId: 'charges', sql: GRAFANA_SQL.charges, params: [carId, sinceIso, 50, 0] },
        {
          refId: 'driveTotals',
          sql: GRAFANA_SQL.driveTotals,
          params: [carId, sinceIso, nowIso],
        },
        { refId: 'chargeTotals', sql: GRAFANA_SQL.chargeTotals, params: [carId, sinceIso] },
        { refId: 'daily', sql: GRAFANA_SQL.daily, params: [carId, sinceIso] },
        { refId: 'position', sql: GRAFANA_SQL.position, params: [carId] },
        { refId: 'latestCharge', sql: GRAFANA_SQL.latestCharge, params: [carId] },
        { refId: 'state', sql: GRAFANA_SQL.state, params: [carId] },
        { refId: 'battery', sql: GRAFANA_SQL.battery, params: [carId, sinceIso] },
        { refId: 'telemetry', sql: GRAFANA_SQL.telemetry, params: [carId] },
        {
          refId: 'recentDriving',
          sql: GRAFANA_SQL.recentDriving,
          params: [carId, recent30Since, nowIso],
        },
      ],
      signal,
      fetcher,
    ),
    readGrafanaSoftware(config, carId, signal, fetcher),
  ]);

  const cars = batch.cars.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      id: Number(row.id),
      name: typeof row.name === 'string' && row.name ? row.name : '我的车辆',
      model: typeof row.model === 'string' ? row.model : '',
      trim: typeof row.trim === 'string' ? row.trim : '',
    };
  });
  const car = cars.find((c) => c.id === carId);
  if (!car) throw new Error('未找到对应车辆');

  const drives = batch.drives.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      ...row,
      date: dateString(row.date),
    } as unknown as Drive;
  });

  const charges = batch.charges.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      ...row,
      date: dateString(row.date),
    } as unknown as Charge;
  });

  const driveTotals = normalizeRecord(batch.driveTotals[0] ?? {});
  const chargeTotals = normalizeRecord(batch.chargeTotals[0] ?? {});
  const totals: NonNullable<Dashboard['totals']> = {
    distance: numberOrNull(driveTotals.distance) ?? 0,
    driveCount: numberOrNull(driveTotals.driveCount) ?? 0,
    consumption: numberOrNull(driveTotals.consumption),
    consumptionDriveCount: numberOrNull(driveTotals.consumptionDriveCount) ?? 0,
    consumptionDistance: numberOrNull(driveTotals.consumptionDistance) ?? 0,
    consumptionExcludedDriveCount:
      numberOrNull(driveTotals.consumptionExcludedDriveCount) ?? 0,
    powerEstimatedDriveCount:
      numberOrNull(driveTotals.powerEstimatedDriveCount) ?? 0,
    energy: numberOrNull(chargeTotals.energy) ?? 0,
    chargeCount: numberOrNull(chargeTotals.chargeCount) ?? 0,
    cost: numberOrNull(chargeTotals.cost) ?? 0,
    missingCosts: numberOrNull(chargeTotals.missingCosts) ?? 0,
    missingCostEnergy: numberOrNull(chargeTotals.missingCostEnergy) ?? 0,
    estimableCosts: numberOrNull(chargeTotals.estimableCosts) ?? 0,
  };

  const recentRow = normalizeRecord(batch.recentDriving[0] ?? {});
  const recent30 = {
    driveCount: numberOrNull(recentRow.driveCount) ?? 0,
    distance: numberOrNull(recentRow.distance) ?? 0,
  };

  const daily = batch.daily.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      date: dayString(row.date),
      distance: numberOrNull(row.distance) ?? 0,
    };
  });

  const battery = batch.battery.map((raw) => {
    const row = normalizeRecord(raw);
    return {
      date: dayString(row.date),
      range: numberOrNull(row.range) ?? 0,
    };
  });

  const dashboard: Dashboard = {
    car,
    asOf: nowIso,
    status: mergeDatabaseStatus(
      batch.position[0] ? normalizeRecord(batch.position[0]) : {},
      batch.latestCharge[0] ? normalizeRecord(batch.latestCharge[0]) : {},
      batch.state[0] ?? {},
      batch.telemetry[0] ?? {},
      software,
    ),
    drives,
    charges,
    totals,
    recent30,
    daily,
    battery,
    truncated: totals.driveCount > 50 || totals.chargeCount > 50,
  };

  return dashboard as T;
}

export type { DriveDetailData };
