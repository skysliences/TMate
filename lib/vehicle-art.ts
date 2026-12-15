export type VehicleArt = {
  id: 'model-3' | 'model-y' | 'model-s' | 'model-x';
  label: string;
  src: string;
};

const VEHICLE_ARTS: Record<VehicleArt['id'], VehicleArt> = {
  'model-3': {
    id: 'model-3',
    label: 'Tesla Model 3',
    src: '/vehicles/model-3.webp',
  },
  'model-y': {
    id: 'model-y',
    label: 'Tesla Model Y',
    src: '/vehicles/model-y.webp',
  },
  'model-s': {
    id: 'model-s',
    label: 'Tesla Model S',
    src: '/vehicles/model-s.webp',
  },
  'model-x': {
    id: 'model-x',
    label: 'Tesla Model X',
    src: '/vehicles/model-x.webp',
  },
};

export function formatCarModel(model: string | null | undefined): string {
  const trimmed = (model ?? '').trim();
  if (!trimmed) return '';
  return /^model\b|cyber/i.test(trimmed) ? trimmed : `Model ${trimmed}`;
}

export function resolveVehicleArt(model: string | null | undefined): VehicleArt {
  const normalized = (model ?? '').trim();
  if (/^(?:model\s*)?y\b|\bmodel\s*y\b/i.test(normalized)) {
    return VEHICLE_ARTS['model-y'];
  }
  if (/^(?:model\s*)?s\b|\bmodel\s*s\b/i.test(normalized)) {
    return VEHICLE_ARTS['model-s'];
  }
  if (/^(?:model\s*)?x\b|\bmodel\s*x\b/i.test(normalized)) {
    return VEHICLE_ARTS['model-x'];
  }
  return VEHICLE_ARTS['model-3'];
}
