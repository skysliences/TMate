// Project-local toolchain and private signing material; keep signing credentials out of the APK.
import {
  access,
  chmod,
  mkdir,
  readFile,
  writeFile,
  copyFile,
} from 'node:fs/promises';
import { randomBytes, createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const vivo = process.argv.includes('--vivo');
const channel = vivo ? 'vivo' : 'standalone';
const unsigned = vivo && process.argv.includes('--unsigned');
if (unsigned && process.env.VOLTLOG_KEYSTORE)
  throw new Error('Unset VOLTLOG_KEYSTORE for an unsigned handoff');
const root = fileURLToPath(new URL('../', import.meta.url));
const tools = join(root, 'work/android-toolchain');
const signing = join(root, 'work/android-signing');
const secretsFile = join(signing, 'signing.json');
const store = join(signing, 'voltlog-release.keystore');
const jdk = process.env.TMATE_JAVA_HOME || process.env.VOLTLOG_JAVA_HOME || process.env.JAVA_HOME || join(tools, 'jdk/Contents/Home');
const env = {
  ...process.env,
  JAVA_HOME: jdk,
  ANDROID_HOME: process.env.ANDROID_HOME || join(tools, 'sdk'),
  ANDROID_USER_HOME:
    process.env.ANDROID_USER_HOME || join(tools, 'android-user'),
  GRADLE_USER_HOME:
    process.env.GRADLE_USER_HOME || join(tools, 'gradle-cache'),
};
process.umask(0o077);
const exists = async (file) =>
  access(file).then(
    () => true,
    () => false,
  );
function run(command, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: 'inherit' });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Android build command failed (${code})`)),
    );
  });
}
const projectStore = join(root, 'android/app/tmate.keystore');
let selectedStore;
if (env.VOLTLOG_KEYSTORE) {
  selectedStore = resolve(root, env.VOLTLOG_KEYSTORE);
} else if (!unsigned && await exists(projectStore)) {
  selectedStore = projectStore;
}
if (selectedStore) {
  await access(selectedStore);
  if (!env.VOLTLOG_STORE_PASSWORD || !env.VOLTLOG_KEY_PASSWORD) {
    throw new Error(
      'Set VOLTLOG_STORE_PASSWORD and VOLTLOG_KEY_PASSWORD for the selected Android keystore',
    );
  }
  env.VOLTLOG_KEYSTORE = selectedStore;
  if (selectedStore === projectStore) env.VOLTLOG_KEY_ALIAS ||= 'tmate';
}

await access(join(jdk, 'bin/java'));
await access(join(env.ANDROID_HOME, 'platforms/android-36/android.jar'));
if (vivo && !unsigned && !selectedStore)
  throw new Error(channel + ' release requires the existing signing keystore');
if (!selectedStore && !unsigned) {
  await mkdir(signing, { recursive: true, mode: 0o700 });
  await chmod(signing, 0o700);
  if (!(await exists(secretsFile))) {
    if (await exists(store))
      throw new Error(
        'Existing signing key has no password file; refusing to replace it',
      );
    await writeFile(
      secretsFile,
      JSON.stringify({ password: randomBytes(32).toString('hex') }),
      { flag: 'wx', mode: 0o600 },
    );
  }
  const { password } = JSON.parse(await readFile(secretsFile, 'utf8'));
  if (typeof password !== 'string' || password.length < 32)
    throw new Error('Invalid signing configuration');
  env.VOLTLOG_KEYSTORE = store;
  env.VOLTLOG_STORE_PASSWORD = password;
  env.VOLTLOG_KEY_PASSWORD = password;
  if (!(await exists(store))) {
    await run(join(jdk, 'bin/keytool'), [
      '-genkeypair',
      '-keystore',
      store,
      '-storetype',
      'PKCS12',
      '-alias',
      'voltlog',
      '-keyalg',
      'RSA',
      '-keysize',
      '3072',
      '-validity',
      '10000',
      '-dname',
      'CN=TMate Local',
      '-storepass:env',
      'VOLTLOG_STORE_PASSWORD',
      '-keypass:env',
      'VOLTLOG_KEY_PASSWORD',
      '-noprompt',
    ]);
  }
  await chmod(store, 0o600);
  await chmod(secretsFile, 0o600);
}
await run(
  process.env.TMATE_GRADLE || './gradlew',
  [
    '--no-daemon',
    '--console=plain',
    '--max-workers=4',
    '-PtmateDistribution=' + channel,
    ...(vivo ? [':app:testReleaseUnitTest'] : []),
    'assembleRelease',
    'lintRelease',
  ],
  join(root, 'android'),
);
if (!vivo) await run(
  process.env.TMATE_GRADLE || './gradlew',
  ['--no-daemon', '--console=plain', '--max-workers=4', '-PtmateDistribution=play', 'bundleRelease'],
  join(root, 'android'),
);
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const metadata = JSON.parse(await readFile(
  join(root, 'android/app/build/outputs/apk/release/output-metadata.json'), 'utf8',
)).elements[0];
if (vivo && (metadata.versionName !== version || metadata.versionCode !== 14))
  throw new Error('Unexpected vivo APK version');
const filename = vivo
  ? `TMate-${version}-${metadata.versionCode}-vivo-${unsigned ? 'unsigned' : 'release'}.apk`
  : `TMate-${version}-android.apk`;
const bundleFilename = `TMate-${version}-android.aab`;
const output = join(root, 'outputs', filename);
const bundleOutput = join(root, 'outputs', bundleFilename);
await mkdir(join(root, 'outputs'), { recursive: true });
const releaseApk = join(root, 'android/app/build/outputs/apk/release',
  unsigned ? 'app-release-unsigned.apk' : 'app-release.apk');
if (vivo) {
  const policyFiles = ['en', 'zh-TW', 'es', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'id', 'vi', 'th', 'tr', 'pl', 'nl'];
  for (const locale of ['zh-CN', ...policyFiles]) {
    const chinese = locale === 'zh-CN';
    const entry = chinese ? 'privacy.txt' : `privacy/${locale}.txt`;
    const source = chinese
      ? join(root, 'outputs/TMate-Vivo-Privacy.txt')
      : join(root, 'android/app/src', channel, 'assets', entry);
    const packed = execFileSync('unzip', ['-p', releaseApk, `assets/${entry}`]);
    const filename = chinese ? 'privacy.html' : 'privacy-' + locale + '.html';
    const web = await readFile(join(root, `outputs/${channel}-privacy-web`, filename));
    const offline = execFileSync('unzip', ['-p', releaseApk, 'assets/policy-web/' + filename]);
    const text = Array.from(
      web.toString().matchAll(/<(h1|h2|p)(?: class="meta")?>(.*?)<\/\1>/g),
      ([, , line]) => line.replace(/<[^>]+>/g, '').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&'),
    ).join('\n\n');
    if (!web.equals(offline) || text !== packed.toString().trim().replaceAll('\r\n', '\n')) {
      throw new Error(channel + ' web/first-launch policy mismatch: ' + locale);
    }
    if (!packed.length || !packed.equals(await readFile(source))) {
      throw new Error(`Incorrect ${channel} privacy policy for ${locale}`);
    }
  }
}
await copyFile(releaseApk, output);
if (!vivo) await copyFile(
  join(root, 'android/app/build/outputs/bundle/release/app-release.aab'),
  bundleOutput,
);
if (!unsigned) await run(join(env.ANDROID_HOME, 'build-tools/36.0.0/apksigner'), [
  'verify',
  '--verbose',
  '--print-certs',
  output,
]);
const bytes = await readFile(output);
await writeFile(
  `${output}.sha256`,
  `${createHash('sha256').update(bytes).digest('hex')}  ${filename}\n`,
);
console.log(
  `${unsigned ? 'UNSIGNED - do not submit' : 'APK ready'}: ${output} (${(bytes.length / 1048576).toFixed(1)} MiB)`,
);
if (!vivo) {
  const bundleBytes = await readFile(bundleOutput);
  await writeFile(
    `${bundleOutput}.sha256`,
    `${createHash('sha256').update(bundleBytes).digest('hex')}  ${bundleFilename}\n`,
  );
  console.log(
    `AAB ready: ${bundleOutput} (${(bundleBytes.length / 1048576).toFixed(1)} MiB)`,
  );
}
console.log(
  'Keep your Android signing keystore and credentials privately backed up for future app updates.',
);
