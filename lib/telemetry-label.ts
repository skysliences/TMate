import type { TelemetrySource } from './data';

export function telemetryLabel(
  source?: TelemetrySource,
  recordedAt?: string | null,
  translate: (message: string) => string = (message) => message,
  locale = 'zh-CN',
) {
  if (source === 'mqtt') return translate('MQTT · 测量时间未提供');
  if (!source) return translate('暂无有效记录');
  if (!recordedAt || !Number.isFinite(Date.parse(recordedAt)))
    return translate('记录时间未提供');
  const date = new Date(recordedAt).toLocaleString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  });
  return `${translate(source === 'demo' ? '演示记录' : '最后记录')} · ${date}`;
}
