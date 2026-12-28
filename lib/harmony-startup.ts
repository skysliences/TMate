import { harmonyCall, harmonyNotify } from './harmony-bridge.ts';
import { harmony } from './harmony-distribution.ts';
import { registerNativePrivacy } from './native-privacy.ts';

if (harmony) {
  document.documentElement.dataset.distribution = 'harmony';
  registerNativePrivacy({
    requestVehicleAccess: (language) =>
      harmonyCall<boolean>('vehicle', { language }),
    showPolicy: (language) => harmonyNotify('policy', { language }),
  });
}
