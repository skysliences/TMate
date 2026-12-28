// Only distributions with a native consent screen define this build number.
declare const __TMATE_NATIVE_BUILD__: number;
export const nativeBuild =
  typeof __TMATE_NATIVE_BUILD__ === 'number' ? __TMATE_NATIVE_BUILD__ : 0;
export const hasNativePrivacy = () => nativeBuild > 0;

type PrivacyBridge = {
  requestVehicleAccess(language?: string): Promise<boolean>;
  showPolicy(language: string): void | Promise<void>;
};

let bridge: PrivacyBridge | undefined;
export function registerNativePrivacy(provider: PrivacyBridge) {
  bridge = provider;
}

export async function allowVehicleAccess(language?: string) {
  if (!hasNativePrivacy()) return true;
  try {
    return (await bridge?.requestVehicleAccess(language)) === true;
  } catch {
    return false;
  }
}

export async function showNativePolicy(language: string) {
  try {
    await bridge?.showPolicy(language);
  } catch {
    // The native dialog reports load failures in the selected language.
  }
}
