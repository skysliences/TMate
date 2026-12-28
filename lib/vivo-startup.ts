import { registerPlugin } from '@capacitor/core';
import { clearLegacyMapSettings, vivo } from './distribution.ts';
import { registerNativePrivacy } from './native-privacy.ts';

if (vivo) {
  const privacy = registerPlugin<{
    showPolicy(options: { language: string }): Promise<void>;
    requestVehicleAccess(options: {
      language?: string;
    }): Promise<{ allowed: boolean }>;
  }>('VivoPrivacy');
  registerNativePrivacy({
    requestVehicleAccess: async (language) =>
      (await privacy.requestVehicleAccess({ language })).allowed,
    showPolicy: (language) => privacy.showPolicy({ language }),
  });
  document.documentElement.dataset.distribution = 'vivo';
  try {
    clearLegacyMapSettings(window.localStorage);
  } catch {
    // Custom map providers are removed at build time even if storage is unavailable.
  }
}
