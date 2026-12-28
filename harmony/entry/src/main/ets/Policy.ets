export class Policy {
  text: string = '';
  accept: string = '';
  decline: string = '';
  close: string = '';
  cancel: string = '';
  withdraw: string = '';
  confirm: string = '';
  error: string = '';
  vehicle_title: string = '';
  vehicle_copy: string = '';
}

export interface PolicyBundle {
  revision: string;
  policies: Record<string, Policy>;
}

export function selectPolicy(bundle: PolicyBundle, language: string): Policy {
  const tag = language.toLowerCase();
  const key = /^zh-(hant|hk|tw|mo)/.test(tag) ? 'zh-TW' : tag.split('-')[0];
  return bundle.policies[key] ?? bundle.policies['en'];
}
