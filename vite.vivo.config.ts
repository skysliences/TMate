import { defineConfig, mergeConfig } from 'vite';
import mobile from './vite.mobile.config';

export default defineConfig(({ mode }) => {
  if (mode !== 'vivo' && mode !== 'vivoAmap')
    throw new Error('Expected vivo or vivoAmap mode');
  const test = mode === 'vivoAmap';
  return mergeConfig(mobile, {
    define: {
      __TMATE_DISTRIBUTION__: JSON.stringify(mode),
      __TMATE_NATIVE_BUILD__: test ? '13' : '14',
    },
    plugins: [
      {
        name: 'vivo-distribution',
        transformIndexHtml: (html: string) =>
          html.replace(
            '<head>',
            '<head><meta name="tmate-distribution" content="' + mode + '">',
          ),
      },
    ],
    build: { outDir: test ? '../work/vivo-amap-web' : '../work/vivo-web' },
  });
});
