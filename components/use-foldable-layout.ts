'use client';
import { useEffect, useState } from 'react';
import { harmony } from '@/lib/harmony-distribution';
import {
  classifyViewportLayout,
  type FoldableLayout,
  type NativeSceneGeometry,
} from '@/lib/foldable-layout';

declare global {
  interface Window {
    __TMATE_SCENE_GEOMETRY__?: NativeSceneGeometry;
  }
}

const DEFAULT_LAYOUT: FoldableLayout = classifyViewportLayout(390, 844);

function readWindowLayout(nativeScene?: NativeSceneGeometry | null): FoldableLayout {
  if (typeof window === 'undefined') return DEFAULT_LAYOUT;
  // ArkWeb only shrinks its visual viewport for the IME. Device posture
  // follows the layout viewport, including real rotations and window resizes.
  const viewport = harmony ? null : window.visualViewport;
  const width =
    viewport?.width ?? window.innerWidth ?? nativeScene?.width ?? 390;
  const height =
    viewport?.height ??
    window.innerHeight ??
    nativeScene?.height ??
    844;
  return classifyViewportLayout(
    width,
    height,
    nativeScene ?? window.__TMATE_SCENE_GEOMETRY__ ?? null,
  );
}

export function useFoldableLayout(): FoldableLayout {
  const [layout, setLayout] = useState<FoldableLayout>(DEFAULT_LAYOUT);

  useEffect(() => {
    let rafId: number | null = null;
    let latestNative: NativeSceneGeometry | null =
      window.__TMATE_SCENE_GEOMETRY__ ?? null;

    const sync = () => {
      const next = readWindowLayout(latestNative);
      setLayout((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.posture === next.posture &&
        prev.hingeStatus === next.hingeStatus &&
        prev.isHalfFolded === next.isHalfFolded &&
        prev.horizontalSizeClass === next.horizontalSizeClass &&
        prev.verticalSizeClass === next.verticalSizeClass
          ? prev
          : next,
      );
    };

    const scheduleSync = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        sync();
      });
    };

    const onSceneGeometry = (event: Event) => {
      const custom = event as CustomEvent<NativeSceneGeometry>;
      if (custom.detail) {
        latestNative = custom.detail;
      }
      scheduleSync();
    };

    sync();
    window.addEventListener('resize', scheduleSync, { passive: true });
    window.addEventListener('orientationchange', scheduleSync, { passive: true });
    window.addEventListener('tmate:scene-geometry', onSceneGeometry);
    const viewport = harmony ? null : window.visualViewport;
    viewport?.addEventListener('resize', scheduleSync, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      window.removeEventListener('tmate:scene-geometry', onSceneGeometry);
      viewport?.removeEventListener('resize', scheduleSync);
    };
  }, []);

  return layout;
}
