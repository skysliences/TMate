import { build } from 'vite';
import {
  statSync,
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';

const raw = resolve('harmony/entry/src/main/resources/rawfile');
const read = (path) => readFileSync(path, 'utf8');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const languages = [
  'zh',
  'zh-TW',
  'en',
  'de',
  'es',
  'fr',
  'id',
  'it',
  'ja',
  'ko',
  'nl',
  'pl',
  'pt',
  'th',
  'tr',
  'vi',
];

function policy(language) {
  const { text, ...strings } = JSON.parse(
    read('harmony/privacy/' + language + '.json'),
  );
  if (
    Object.keys(strings).length !== 9 ||
    !text.includes('chinabugotech@gmail.com') ||
    !text.includes('HarmonyOS') ||
    !text.includes('Huawei Map Kit') ||
    /OpenStreetMap|CARTO/.test(text) ||
    !text.includes('restapi.amap.com') ||
    !strings.vehicle_copy?.includes('Huawei Map Kit')
  )
    throw new Error('Invalid policy ' + language);
  return [language, { ...strings, text }];
}

mkdirSync(raw, { recursive: true });
copyFileSync('node_modules/lucide-react/LICENSE', raw + '/lucide-license.txt');
const policies = Object.fromEntries(languages.map(policy));
writeFileSync(
  raw + '/policies.json',
  JSON.stringify({ revision: hash(JSON.stringify(policies)), policies }),
);
await build({ configFile: 'vite.harmony.config.ts', mode: 'harmony' });
const html = raw + '/www/index.html';
// ArkWeb loads only raster images directly. API calls still require the native bridge.
const mapImages = ['https://restapi.amap.com/v3/staticmap'];
const csp =
  "default-src 'none'; script-src 'self' resource:; style-src 'self' resource: 'unsafe-inline'; img-src 'self' resource: data: " +
  mapImages.join(' ') +
  "; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
const page = read(html)
  .replaceAll(' crossorigin', '')
  .replace('type="module"', 'defer')
  .replace(
    '<head>',
    '<head><meta http-equiv="Content-Security-Policy" content="' + csp + '">',
  );
const bundle = read(raw + '/www/' + page.match(/<script[^>]+src="([^"]+)"/)[1]);
new Script(bundle);
if (
  !bundle.includes('mapOpen') ||
  !bundle.includes('restapi.amap.com') ||
  /tile\.openstreetmap\.org|basemaps\.cartocdn\.com|test-web-key/i.test(bundle) ||
  /openstreetmap|cartocdn/i.test(csp)
) {
  throw new Error('Invalid Harmony map configuration');
}
writeFileSync(html, page);
if (process.argv.includes('--prepare')) process.exit(0);

const tools =
  process.env.HARMONY_TOOLS || resolve('work/harmony-tools/command-line-tools');
const env = {
  ...process.env,
  DEVECO_SDK_HOME: process.env.DEVECO_SDK_HOME || tools + '/sdk',
};
const hvigor = process.env.HVIGOR || tools + '/bin/hvigorw';
if (!existsSync(hvigor))
  throw new Error(
    'Set HARMONY_TOOLS to the HarmonyOS command-line-tools directory',
  );
execFileSync(
  hvigor,
  [
    '--mode',
    'module',
    '-p',
    'product=default',
    '-p',
    'module=entry@default',
    '-p',
    'buildMode=release',
    'assembleHap',
    '--no-daemon',
  ],
  { cwd: 'harmony', env, stdio: 'inherit' },
);
const app = JSON.parse(read('harmony/AppScope/app.json5')).app;
const buildDir = 'harmony/entry/build/default/outputs/default/';
const signed = buildDir + 'entry-default-signed.hap';
const unsigned = buildDir + 'entry-default-unsigned.hap';
const variant =
  existsSync(signed) &&
  (!existsSync(unsigned) ||
    statSync(signed).mtimeMs >= statSync(unsigned).mtimeMs)
    ? 'signed'
    : 'unsigned';
const name =
  'TMate-' +
  app.versionName +
  '-' +
  app.versionCode +
  '-HarmonyOS-' +
  variant +
  '.hap';
mkdirSync('outputs', { recursive: true });
copyFileSync(buildDir + 'entry-default-' + variant + '.hap', 'outputs/' + name);
writeFileSync(
  'outputs/' + name + '.sha256',
  hash(readFileSync('outputs/' + name)) + '  ' + name + '\n',
);
console.log('outputs/' + name);
