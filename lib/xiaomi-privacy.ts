import { Capacitor, registerPlugin } from '@capacitor/core';

const privacy = registerPlugin<{
  showPolicy(options: { language: string }): Promise<void>;
  requestVehicleAccess(options: {
    language?: string;
  }): Promise<{ allowed: boolean }>;
}>('XiaomiPrivacy');

export const isXiaomi = () => Capacitor.isPluginAvailable('XiaomiPrivacy');

export async function allowVehicleAccess(language?: string) {
  if (!isXiaomi()) return true;
  try {
    return (await privacy.requestVehicleAccess({ language })).allowed === true;
  } catch {
    return false;
  }
}

export async function showXiaomiPolicy(language: string) {
  try {
    await privacy.showPolicy({ language });
  } catch {
    // The native dialog reports load failures in the selected language.
  }
}
