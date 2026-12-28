import { mergeConfig } from 'vite';
import mobile from './vite.mobile.config';

export default mergeConfig(mobile, {
  define: { __TMATE_DISTRIBUTION__: JSON.stringify('harmony'), __TMATE_NATIVE_BUILD__: '1' },
  build: {
    modulePreload: false,
    rolldownOptions: { output: { format: 'iife', codeSplitting: false } },
    outDir: '../harmony/entry/src/main/resources/rawfile/www',
  },
});
