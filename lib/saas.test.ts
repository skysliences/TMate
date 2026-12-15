import assert from 'node:assert/strict';
import test from 'node:test';
import { translateDisplayError } from './localized-errors.ts';
import { saasLogin } from './saas.ts';
import { english, translations } from './translations.ts';

const credentials = {
  base: 'https://cloud.example',
  account: 'test@example.com',
  password: 'test-password',
};

const render = (error: Error, language: string) =>
  translateDisplayError(
    error,
    language,
    (key) => translations[language]?.[key] ?? english[key] ?? key,
  );

void test('Cloud login uses localized status messages and limits custom 401 detail to Simplified Chinese', async (t) => {
  let status = 401;
  let detail = '账号或密码错误';
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: detail }, { status }),
  );

  await assert.rejects(saasLogin(credentials), (error: Error) => {
    assert.equal(
      render(error, 'de-DE'),
      'Das Cloud-Konto oder das Passwort ist falsch.',
    );
    assert.equal(render(error, 'zh-CN'), '云服务账号或密码错误');
    return true;
  });

  detail = '账号暂时锁定';
  await assert.rejects(saasLogin(credentials), (error: Error) => {
    assert.equal(
      render(error, 'ja-JP'),
      'クラウドサービスのアカウントまたはパスワードが正しくありません。',
    );
    assert.equal(render(error, 'zh-CN'), '云服务账号或密码错误：账号暂时锁定');
    return true;
  });

  detail = credentials.password;
  await assert.rejects(saasLogin(credentials), (error: Error) => {
    assert.equal(render(error, 'zh-CN'), '云服务账号或密码错误');
    return true;
  });

  detail = '云服务后台错误';
  status = 503;
  await assert.rejects(saasLogin(credentials), (error: Error) => {
    assert.match(render(error, 'de-DE'), /Anmeldung.*HTTP 503/);
    assert.doesNotMatch(render(error, 'de-DE'), /云服务后台错误/);
    return true;
  });
});

void test('Cloud login localizes request failures and preserves caller cancellation', async (t) => {
  let transportError: Error = new TypeError('Failed to fetch');
  t.mock.method(globalThis, 'fetch', async () => {
    throw transportError;
  });

  await assert.rejects(saasLogin(credentials), (error: Error) => {
    assert.match(render(error, 'de-DE'), /Verbindung zu TMate Cloud/);
    return true;
  });

  const controller = new AbortController();
  transportError = new DOMException('Aborted', 'AbortError');
  controller.abort();
  await assert.rejects(
    saasLogin(credentials, controller.signal),
    (error) => error === transportError,
  );
});
