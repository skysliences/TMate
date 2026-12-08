import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'dev.bugo.voltlog',
  appName: 'TMate',
  webDir: 'www',
  backgroundColor: '#eef3fa',
  server: { androidScheme: 'https' },
  ios: { contentInset: 'never', initialFocus: false },
  android: { allowMixedContent: false },
  plugins: {
    SystemBars: { insetsHandling: 'disable' },
    // Keep Android content inside the native insets even when WebView reports zero.
    SafeArea: { initialViewportFitCover: false, detectViewportFitCoverChanges: false },
  },
};
export default config;
