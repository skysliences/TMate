import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import {
  assertReadOnlySql,
  bindSqlParams,
  discoverGrafanaDatasource,
  pickTeslaMateDatasource,
  queryGrafanaEndpoint,
  runGrafanaBatch,
  type GrafanaConfig,
  type GrafanaFetch,
} from './grafana.ts';
import { LocalizedError, translateDisplayError } from './localized-errors.ts';
import type { CarInfo, Dashboard, TrackPoint } from './data.ts';
import type { DriveDetailData } from './drive-detail.ts';

void test('Grafana SQL guard enforces strictly read-only queries and blocks token table access', () => {
  assert.equal(assertReadOnlySql('  SELECT 1 '), 'SELECT 1');
  assert.equal(
    assertReadOnlySql('WITH a AS (SELECT 1) SELECT * FROM a'),
    'WITH a AS (SELECT 1) SELECT * FROM a',
  );
  assert.throws(() => assertReadOnlySql('DELETE FROM drives'), /只读/);
  assert.throws(() => assertReadOnlySql('SELECT 1; DROP TABLE cars'), /多语句/);
  assert.throws(
    () => assertReadOnlySql('SELECT * FROM tokens'),
    /令牌表/,
  );
  assert.throws(
    () => assertReadOnlySql('SELECT * FROM public."tokens"'),
    /令牌表/,
  );
});

void test('bindSqlParams only accepts non-negative safe integers and strict ISO UTC timestamps', () => {
  const sql = bindSqlParams(
    'SELECT * FROM drives WHERE car_id=$1 AND start_date >= $2 LIMIT $3 OFFSET $4',
    [1, '2026-11-08T16:00:00.000Z', 50, 0],
  );
  assert.ok(sql.includes('car_id=1'));
  assert.ok(
    sql.includes("('2026-11-08T16:00:00.000Z'::timestamptz AT TIME ZONE 'UTC')"),
  );
  assert.ok(sql.includes('LIMIT 50 OFFSET 0'));
  assert.throws(() => bindSqlParams('SELECT $1', [-1]));
  assert.throws(() => bindSqlParams('SELECT $1', ['1; DROP TABLE cars']));
  assert.throws(() => bindSqlParams('SELECT $1', ['2026-11-08 16:00:00']));
});

void test('discoverGrafanaDatasource picks TeslaMate PostgreSQL from /api/frontend/settings and falls back to /api/datasources', async () => {
  const picked = pickTeslaMateDatasource([
    { uid: 'prom1', name: 'Prometheus', type: 'prometheus', isDefault: true },
    { uid: 'pg-other', name: 'Analytics', type: 'postgres', isDefault: false },
    {
      uid: 'PC98BA2F4D77E1A42',
      name: 'TeslaMate',
      type: 'grafana-postgresql-datasource',
      isDefault: false,
    },
  ]);
  assert.equal(picked?.uid, 'PC98BA2F4D77E1A42');

  const calls: string[] = [];
  const fetcher: GrafanaFetch = async (url, options) => {
    calls.push(`${options.method} ${url}`);
    assert.equal(options.headers.Authorization, 'Bearer glsa_test_token');
    if (url.endsWith('/api/frontend/settings')) {
      return new Response(
        JSON.stringify({
          datasources: {
            TeslaMate: {
              id: 2,
              uid: 'ds-tm-1',
              name: 'TeslaMate',
              type: 'grafana-postgresql-datasource',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('not found', { status: 404 });
  };

  const ds = await discoverGrafanaDatasource(
    {
      base: 'https://grafana.example.com/grafana',
      auth: { type: 'token', token: 'glsa_test_token' },
    },
    new AbortController().signal,
    '',
    fetcher,
  );
  assert.equal(ds.uid, 'ds-tm-1');
  assert.equal(ds.id, 2);
  assert.deepEqual(calls, [
    'GET https://grafana.example.com/grafana/api/frontend/settings',
  ]);
});

void test('Grafana HTTP and query errors keep diagnostics when the UI changes language', async () => {
  const config: GrafanaConfig = {
    base: 'https://grafana.example.com',
    auth: { type: 'none' },
    datasource: { uid: 'tm', name: 'TeslaMate', type: 'postgres' },
  };
  const signal = new AbortController().signal;
  const identity = (message: string) => message;
  await assert.rejects(
    discoverGrafanaDatasource(config, signal, '', async () =>
      new Response('Service unavailable', { status: 503 }),
    ),
    (error) => {
      assert.ok(error instanceof LocalizedError);
      assert.equal(
        translateDisplayError(error, 'en-US', identity),
        'Grafana returned an error (HTTP 503). Check the service status.',
      );
      assert.match(translateDisplayError(error, 'ja-JP', identity), /エラー.*HTTP 503/);
      return true;
    },
  );
  await assert.rejects(
    runGrafanaBatch(config, [{ refId: 'A', sql: 'SELECT 1' }], signal, async () =>
      new Response(
        JSON.stringify({ results: { A: { error: 'permission denied for relation drives' } } }),
        { status: 400 },
      ),
    ),
    (error) => {
      assert.ok(error instanceof LocalizedError);
      assert.equal(error.message, 'permission denied for relation drives');
      assert.equal(
        translateDisplayError(error, 'fr-FR', identity),
        'La requête Grafana a échoué : permission denied for relation drives (HTTP 400)',
      );
      return true;
    },
  );
});

// Helper: execute Grafana /api/ds/query rawSql batches against a real PGlite database
// and encode results as Grafana DataFrame JSON (including stringified jsonb & epoch-ms timestamps).
function createMockGrafanaFetcher(db: PGlite): GrafanaFetch {
  return async (url, options) => {
    if (!url.endsWith('/api/ds/query'))
      return new Response(JSON.stringify({ error: 'unexpected endpoint' }), {
        status: 404,
      });
    const body = options.body as {
      queries: { refId: string; rawSql: string }[];
    };
    const results: Record<string, unknown> = {};
    for (const q of body.queries) {
      try {
        const res = await db.query(q.rawSql);
        const fields = res.fields.map((f) => ({
          name: f.name,
          type: f.dataTypeID === 1184 || f.dataTypeID === 1114 ? 'time' : 'string',
        }));
        const values: unknown[][] = fields.map(() => []);
        for (const row of res.rows as Record<string, unknown>[]) {
          fields.forEach((field, idx) => {
            const v = row[field.name];
            if (v instanceof Date) values[idx].push(v.getTime());
            else if (v !== null && typeof v === 'object')
              values[idx].push(JSON.stringify(v));
            else values[idx].push(v ?? null);
          });
        }
        results[q.refId] = {
          status: 200,
          frames: [{ schema: { fields }, data: { values } }],
        };
      } catch (error) {
        results[q.refId] = {
          status: 400,
          error: error instanceof Error ? error.message : 'SQL error',
        };
      }
    }
    return new Response(JSON.stringify({ results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}

void test('Grafana direct mode runs end-to-end against a real TeslaMate PostgreSQL schema with non-UTC session timezone', async () => {
  const db = new PGlite();
  try {
    // Intentionally set a non-UTC session timezone to verify UTC timestamp alignment.
    await db.exec(`SET TIME ZONE 'Asia/Shanghai'`);
    await db.exec(`
      CREATE TABLE cars (
        id int PRIMARY KEY,
        name text,
        model text,
        marketing_name text,
        trim_badging text,
        efficiency numeric,
        display_priority int
      );
      CREATE TABLE addresses (
        id int PRIMARY KEY,
        name text,
        road text,
        house_number text,
        neighbourhood text,
        city text,
        county text,
        display_name text,
        latitude numeric,
        longitude numeric,
        raw jsonb
      );
      CREATE TABLE geofences (
        id int PRIMARY KEY,
        name text
      );
      CREATE TABLE positions (
        id bigint PRIMARY KEY,
        car_id int,
        drive_id int,
        date timestamp without time zone,
        latitude numeric,
        longitude numeric,
        speed int,
        power int,
        odometer numeric,
        battery_level int,
        usable_battery_level int,
        rated_battery_range_km numeric,
        est_battery_range_km numeric,
        battery_heater boolean,
        inside_temp numeric,
        outside_temp numeric,
        tpms_pressure_fl numeric,
        tpms_pressure_fr numeric,
        tpms_pressure_rl numeric,
        tpms_pressure_rr numeric
      );
      CREATE TABLE drives (
        id int PRIMARY KEY,
        car_id int,
        start_date timestamp without time zone,
        end_date timestamp without time zone,
        start_position_id bigint,
        end_position_id bigint,
        start_address_id int,
        end_address_id int,
        start_geofence_id int,
        end_geofence_id int,
        start_rated_range_km numeric,
        end_rated_range_km numeric,
        distance numeric,
        duration_min int,
        speed_max int
      );
      CREATE TABLE charging_processes (
        id int PRIMARY KEY,
        car_id int,
        start_date timestamp without time zone,
        end_date timestamp without time zone,
        position_id bigint,
        address_id int,
        geofence_id int,
        charge_energy_added numeric,
        charge_energy_used numeric,
        cost numeric,
        start_battery_level int,
        end_battery_level int,
        end_rated_range_km numeric,
        duration_min int
      );
      CREATE TABLE charges (
        id bigint PRIMARY KEY,
        charging_process_id int,
        date timestamp without time zone,
        charger_power int,
        battery_level int,
        rated_battery_range_km numeric
      );
      CREATE TABLE states (
        id int PRIMARY KEY,
        car_id int,
        state text,
        start_date timestamp without time zone
      );
      CREATE TABLE updates (
        id int PRIMARY KEY,
        car_id int,
        version text,
        end_date timestamp without time zone
      );
    `);

    const now = new Date();
    const driveStart = new Date(now.getTime() - 2 * 3600 * 1000);
    const driveMid = new Date(driveStart.getTime() + 4 * 1000);
    const driveEnd = new Date(driveStart.getTime() + 8 * 1000);
    const chargeStart = new Date(now.getTime() - 6 * 3600 * 1000);
    const chargeEnd = new Date(chargeStart.getTime() + 30 * 60 * 1000);
    const utcLiteral = (d: Date) =>
      d.toISOString().replace('T', ' ').replace('Z', '');

    await db.exec(`
      INSERT INTO cars VALUES (1, '小黑', 'Y', '长续航全轮驱动版', '74D', 0.15, 1);
      INSERT INTO geofences VALUES (1, '家');
      INSERT INTO addresses VALUES (1, '张江科学城', '祖冲之路', '100', '张江', '上海市', '浦东新区', '上海市浦东新区祖冲之路100号', 31.205, 121.602, '{}');
      INSERT INTO positions VALUES
        (101, 1, 10, '${utcLiteral(driveStart)}', 31.200, 121.500, 0, 10, 15000, 80, 79, 400, 390, false, 23.5, 21.0, 2.9, 2.9, 2.8, 2.8),
        (102, 1, 10, '${utcLiteral(driveMid)}', 31.203, 121.550, 62, 20, 15005, 79, 78, 395, 385, true, 23.5, 21.0, 2.9, 2.9, 2.8, 2.8),
        (103, 1, 10, '${utcLiteral(driveEnd)}', 31.205, 121.602, 0, -10, 15010, 78, 77, 390, 380, false, 24.0, 21.5, 2.9, 2.9, 2.8, 2.8);
      INSERT INTO drives VALUES
        (10, 1, '${utcLiteral(driveStart)}', '${utcLiteral(driveEnd)}', 101, 103, NULL, 1, 1, NULL, 400, 390, 10.0, 12, 82);
      INSERT INTO charging_processes VALUES
        (20, 1, '${utcLiteral(chargeStart)}', '${utcLiteral(chargeEnd)}', 101, 1, 1, 20.0, 22.0, 11.0, 60, 80, 400, 30);
      INSERT INTO charges VALUES
        (201, 20, '${utcLiteral(chargeStart)}', 40, 60, 300),
        (202, 20, '${utcLiteral(chargeEnd)}', 15, 80, 400);
      INSERT INTO states VALUES (1, 1, 'asleep', '${utcLiteral(driveEnd)}');
      INSERT INTO updates VALUES (1, 1, '2026.26.3', '${utcLiteral(chargeStart)}');
    `);

    const config: GrafanaConfig = {
      base: 'https://grafana.example.com',
      auth: { type: 'basic', username: 'admin', password: 'secret' },
      datasource: {
        uid: 'tm-pg',
        name: 'TeslaMate',
        type: 'grafana-postgresql-datasource',
      },
    };
    const fetcher = createMockGrafanaFetcher(db);
    const signal = new AbortController().signal;

    const { cars } = await queryGrafanaEndpoint<{ cars: CarInfo[] }>(
      config,
      '/cars',
      signal,
      fetcher,
    );
    assert.equal(cars.length, 1);
    assert.equal(cars[0].name, '小黑');
    assert.equal(cars[0].model, 'Y');

    const dashboard = await queryGrafanaEndpoint<Dashboard>(
      config,
      '/cars/1/dashboard?days=30',
      signal,
      fetcher,
    );
    assert.equal(dashboard.car.id, 1);
    assert.equal(dashboard.drives.length, 1);
    assert.equal(dashboard.drives[0].start, '家');
    assert.equal(dashboard.drives[0].end, '张江科学城');
    assert.equal(dashboard.drives[0].date, driveStart.toISOString());
    assert.equal(dashboard.charges.length, 1);
    assert.equal(dashboard.charges[0].location, '家');
    assert.equal(dashboard.totals?.distance, 10);
    assert.equal(dashboard.totals?.driveCount, 1);
    assert.equal(dashboard.totals?.consumption, 15);
    assert.equal(dashboard.recent30?.driveCount, 1);
    assert.equal(dashboard.status.battery, 78);
    assert.equal(dashboard.status.version, '2026.26.3');
    assert.deepEqual(dashboard.status.tires, [2.9, 2.9, 2.8, 2.8]);
    assert.equal(dashboard.status.live, false);

    const track = await queryGrafanaEndpoint<{ points: TrackPoint[] }>(
      config,
      '/cars/1/drives/10/track',
      signal,
      fetcher,
    );
    assert.equal(track.points.length, 3);
    assert.equal(track.points[0].date, driveStart.toISOString());

    const detail = await queryGrafanaEndpoint<DriveDetailData>(
      config,
      '/cars/1/drives/10/detail',
      signal,
      fetcher,
    );
    assert.equal(detail.energy.netMethod, 'rated-range');
    assert.equal(detail.energy.netKwh, 1.5);
    assert.equal(detail.energy.consumptionKwh100Km, 15);
    assert.ok((detail.energy.recoveredKwh ?? 0) > 0);
    assert.equal(detail.battery.series.battery.length, 3);
    assert.equal(detail.battery.series.heater.length, 3);

    const curve = await queryGrafanaEndpoint<{
      points: { date: string; power: number | null; battery: number | null }[];
    }>(config, '/cars/1/charges/20/curve', signal, fetcher);
    assert.equal(curve.points.length, 2);
    assert.equal(curve.points[0].power, 40);

    // Graceful degradation when `updates` table is missing.
    await db.exec('DROP TABLE updates');
    const degraded = await queryGrafanaEndpoint<Dashboard>(
      config,
      '/cars/1/dashboard?days=7',
      signal,
      fetcher,
    );
    assert.equal(degraded.status.version, null);
    assert.equal(degraded.status.versionUnavailable, 'no-table');
    assert.equal(degraded.drives.length, 1);
  } finally {
    await db.close();
  }
});
