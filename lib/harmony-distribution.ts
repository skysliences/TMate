declare const __TMATE_DISTRIBUTION__: string;
export const harmony =
  typeof __TMATE_DISTRIBUTION__ !== 'undefined' &&
  __TMATE_DISTRIBUTION__ === 'harmony';
export const harmonyHttpsMessage = '请使用 HTTPS 地址，局域网连接也需要 HTTPS。';
