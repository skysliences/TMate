import { map, mapCommon, MapComponent } from '@kit.MapKit';
import { BusinessError } from '@kit.BasicServicesKit';

export interface MapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class TripRoute {
  points: mapCommon.LatLng[] = [];
  controller?: map.MapComponentController;
  bounds: mapCommon.LatLngBounds;
  options: mapCommon.MapOptions;

  // Map Kit camera padding and stroke width use physical pixels.
  private padding: number;

  constructor(raw: mapCommon.LatLng[], padding: number) {
    this.padding = padding;
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > 2048) {
      throw new Error('Invalid route length');
    }
    let north = -90, south = 90, east = -180, west = 180;
    for (const point of raw) {
      if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) ||
        Math.abs(point.latitude) > 85 || Math.abs(point.longitude) > 180) {
        throw new Error('Invalid coordinates');
      }
      const p = map.convertCoordinateSync(mapCommon.CoordinateType.WGS84, mapCommon.CoordinateType.GCJ02, point);
      this.points.push(p);
      north = Math.max(north, p.latitude);
      south = Math.min(south, p.latitude);
      east = Math.max(east, p.longitude);
      west = Math.min(west, p.longitude);
    }
    this.bounds = {
      southwest: { latitude: south, longitude: west },
      northeast: { latitude: north, longitude: east }
    };
    this.options = {
      position: { target: { latitude: (north + south) / 2, longitude: (east + west) / 2 }, zoom: 12 },
      myLocationControlsEnabled: false, rotateGesturesEnabled: false, tiltGesturesEnabled: false,
      zoomControlsEnabled: false, maxZoom: 18, approveNumberEnabled: true
    };
  }

  view(action: string): void {
    const controller = this.controller;
    if (!controller) return;
    const last = this.points.length - 1;
    if (action === 'plus' || action === 'minus') {
      controller.moveCamera(action === 'plus' ? map.zoomIn() : map.zoomOut());
    } else if (action === 'start' || action === 'end' || last === 0 ||
      (this.bounds.northeast.latitude === this.bounds.southwest.latitude &&
       this.bounds.northeast.longitude === this.bounds.southwest.longitude)) {
      controller.moveCamera(map.newLatLng(this.points[action === 'end' ? last : 0], 16));
    } else {
      controller.moveCamera(map.newLatLngBounds(this.bounds, this.padding));
    }
  }
}

@Component
export struct TripMap {
  route?: TripRoute;
  failed: (code: number) => void = () => {};
  private active: boolean = true;
  private timer: number = -1;

  aboutToAppear(): void {
    this.timer = setTimeout(() => this.fail(-1), 9000);
  }

  aboutToDisappear(): void {
    this.active = false;
    clearTimeout(this.timer);
    if (this.route) this.route.controller = undefined;
  }

  private fail(code: number): void {
    if (this.active) this.failed(code);
  }

  private async draw(controller: map.MapComponentController): Promise<void> {
    if (!this.route) return;
    this.route.controller = controller;
    controller.on('error', (err: BusinessError) => this.fail(err.code));
    controller.on('mapLoad', () => clearTimeout(this.timer));
    this.route.view('route');
    const points = this.route.points;
    if (points.length > 1) {
      await controller.addPolyline({ points, color: 0xFF096CE5, width: this.getUIContext().vp2px(3.5) });
    }
    if (!this.active) return;
    await controller.addMarker({ position: points[0], icon: $r('app.media.trip_start'), anchorU: 0.5, anchorV: 0.5 });
    if (points.length > 1 && this.active) {
      await controller.addMarker({ position: points[points.length - 1], icon: $r('app.media.trip_end'), anchorU: 0.5, anchorV: 0.5 });
    }
  }

  private ready = (err: BusinessError, controller: map.MapComponentController): void => {
    if (!this.active) return;
    if (err || !controller) {
      this.fail(err?.code ?? -1);
      return;
    }
    this.draw(controller).catch((e: BusinessError) => this.fail(e.code));
  }

  build() {
    if (this.route) {
      MapComponent({ mapOptions: this.route.options, mapCallback: this.ready })
        .width('100%').height('100%')
    }
  }
}
