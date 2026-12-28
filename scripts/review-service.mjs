// A standalone synthetic tenant for QA. No production DB, remote calls or app-specific bypass.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { makeDemo, summarize } from '../lib/data.ts';
import { demoDriveDetail } from '../lib/drive-detail.ts';
import { demoCurve, demoTrack } from '../lib/demo-samples.ts';

const equal = (a, b) => {
  if (typeof a !== 'string' || !b) return false;
  const input = Buffer.from(a);
  const expected = Buffer.from(b);
  return input.length === expected.length && timingSafeEqual(input, expected);
};

export function reviewService({ account, password, readKey }) {
  if (
    !account ||
    !password ||
    password.length < 20 ||
    (readKey && readKey.length < 32)
  )
    throw new Error(
      'Provide a dedicated review account and randomly generated secrets.',
    );
  const data = [makeDemo(1), makeDemo(2)];
  for (const row of data) {
    row.car.name = '模拟车辆 · ' + row.car.name;
    row.status.live = false;
  }
  const sessions = new Map();
  return createServer(async (req, res) => {
    function reply(status, body) {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(body));
    }
    const missing = () => reply(404, { error: 'Not found' });
    const denied = () => reply(401, { error: 'Unauthorized' });
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && pathname === '/api/auth/login') {
        let raw = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 4096) return reply(413, {});
        }
        const input = JSON.parse(raw);
        if (!equal(input.account, account) || !equal(input.password, password))
          return denied();
        const accessToken = randomBytes(32).toString('hex');
        const now = Date.now();
        for (const [key, until] of sessions)
          if (until <= now) sessions.delete(key);
        if (sessions.size >= 512) return reply(429, {});
        sessions.set(accessToken, now + 86400000);
        return reply(200, {
          accessToken,
          user: { email: account, name: '模拟数据', tenantId: 'sample' },
        });
      }
      const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
      if (!equal(token, readKey) && !(sessions.get(token) > Date.now()))
        return denied();
      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        sessions.delete(token);
        return reply(200, {});
      }
      if (req.method !== 'GET') return missing();
      if (pathname === '/api/cars')
        return reply(200, { cars: data.map((d) => d.car) });
      const match =
        /^\/api\/cars\/([12])\/(dashboard|drives|charges)(?:\/(\d+)\/(detail|track|curve))?$/.exec(
          pathname,
        );
      if (!match) return missing();
      const [, id, kind, recordId, action] = match;
      const car = data[Number(id) - 1];
      if (recordId) {
        if (kind === 'dashboard') return missing();
        const item = car[kind].find((r) => r.id === Number(recordId));
        if (!item) return missing();
        if (kind === 'drives' && action === 'detail')
          return reply(200, demoDriveDetail(item));
        if (kind === 'drives' && action === 'track')
          return reply(200, { points: demoTrack(item) });
        if (kind === 'charges' && action === 'curve')
          return reply(200, { points: demoCurve(item) });
        return missing();
      }
      function number(key, fallback, min, max) {
        const n = Number(searchParams.get(key) ?? fallback);
        return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
      }
      const { since, daily, ...totals } = summarize(
        car,
        number('days', 30, 1, 90),
      );
      const recent = (r) => new Date(r.date) >= since;
      if (kind === 'dashboard')
        return reply(200, {
          ...car,
          daily,
          totals,
          drives: car.drives.filter(recent),
          charges: car.charges.filter(recent),
        });
      const rows = car[kind].filter(recent);
      const offset = number('offset', 0, 0, 10000);
      const items = rows.slice(offset, offset + number('limit', 30, 1, 100));
      const nextOffset = offset + items.length;
      return reply(200, {
        items,
        nextOffset,
        hasMore: nextOffset < rows.length,
      });
    } catch {
      return reply(400, { error: 'Invalid request' });
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const {
    REVIEW_ACCOUNT: account,
    REVIEW_PASSWORD: password,
    REVIEW_READ_KEY: readKey,
  } = process.env;
  reviewService({ account, password, readKey }).listen(
    4791,
    '127.0.0.1',
    () => {
      console.log(
        'Synthetic tenant listening on 127.0.0.1:4791. Serve only behind an HTTPS reverse proxy.',
      );
    },
  );
}
