import type { Charge, Drive, TrackPoint } from './data.ts';

export type CurvePoint = {
  date: string;
  power: number | null;
  battery: number | null;
};

export function demoTrack(record: Drive): TrackPoint[] {
  return Array.from({ length: 70 }, (_, i) => ({
    latitude: 31.205 + i * 0.0005 + Math.sin(i * 0.12) * 0.001,
    longitude: 121.45 + i * 0.0007 + Math.cos(i * 0.13) * 0.002,
    speed:
      i === 0 || i === 69
        ? 0
        : Math.round(Math.max(0, Math.sin(i * 0.13) * 30 + 38)),
    battery: 84 - i * 0.08,
    date: new Date(
      new Date(record.date).getTime() + (i * record.duration * 60000) / 69,
    ).toISOString(),
  }));
}

export function demoCurve(record: Charge): CurvePoint[] {
  return Array.from({ length: 40 }, (_, i) => ({
    date: new Date(
      new Date(record.date).getTime() + (i * record.duration * 60000) / 39,
    ).toISOString(),
    power:
      record.duration > 100 ? (i === 39 ? 0 : 7) : Math.round(110 - i * 2.1),
    battery:
      (record.startBattery ?? 20) +
      (((record.endBattery ?? 80) - (record.startBattery ?? 20)) * i) / 39,
  }));
}
