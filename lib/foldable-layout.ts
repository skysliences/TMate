export type UiSizeClass = 'compact' | 'regular' | 'unspecified';

export type NativeSceneGeometry = {
  width: number;
  height: number;
  horizontalSizeClass: UiSizeClass;
  verticalSizeClass: UiSizeClass;
  isLandscape: boolean;
};

/**
 * Viewport postures aligned to Apple Size Classes & iPhone Duo display geometry:
 * - compact-narrow:         <= 380pt wide (iOS 27 Split View narrow / compact phone)
 * - duo-cover:              381..579pt wide & <= 710pt tall (iPhone Duo 5.4" outer cover ~466x678pt)
 * - compact-phone:          381..579pt wide & > 710pt tall (classic tall phone e.g. 430x932pt)
 * - duo-unfolded-portrait:  580..819pt wide (iPhone Duo 7.6" unfolded portrait ~626x890pt)
 * - duo-unfolded-landscape: >= 820pt wide & <= 740pt tall (iPhone Duo 7.6" unfolded landscape ~890x626pt)
 * - desktop-wide:           >= 820pt wide & > 740pt tall (desktop / large iPad)
 */
export type ViewportPosture =
  | 'compact-narrow'
  | 'duo-cover'
  | 'compact-phone'
  | 'duo-unfolded-portrait'
  | 'duo-unfolded-landscape'
  | 'desktop-wide';

export type NavigationRailMode = 'bottom' | 'top' | 'right-rail';

export type FoldableLayout = {
  width: number;
  height: number;
  posture: ViewportPosture;
  navigationRail: NavigationRailMode;
  useRightRail: boolean;
  isCompactHeight: boolean;
  isCoverScreen: boolean;
  isUnfoldedDuo: boolean;
  splitMasterDetail: boolean;
  twoColumnRecords: boolean;
  horizontalSizeClass: UiSizeClass;
  verticalSizeClass: UiSizeClass;
};

export const COMPACT_NARROW_MAX_WIDTH = 380;
export const DUO_UNFOLDED_MIN_WIDTH = 580;
export const SPLIT_MASTER_DETAIL_MIN_WIDTH = 820;
export const DUO_COVER_MAX_HEIGHT = 710;
export const DUO_LANDSCAPE_MAX_HEIGHT = 740;

export function classifyViewportLayout(
  rawWidth: number,
  rawHeight: number,
  nativeScene?: NativeSceneGeometry | null,
): FoldableLayout {
  const width =
    Number.isFinite(rawWidth) && rawWidth > 0 ? Math.round(rawWidth) : 390;
  const height =
    Number.isFinite(rawHeight) && rawHeight > 0 ? Math.round(rawHeight) : 844;

  let posture: ViewportPosture;
  if (width <= COMPACT_NARROW_MAX_WIDTH) {
    posture = 'compact-narrow';
  } else if (width < DUO_UNFOLDED_MIN_WIDTH) {
    posture = height <= DUO_COVER_MAX_HEIGHT ? 'duo-cover' : 'compact-phone';
  } else if (width < SPLIT_MASTER_DETAIL_MIN_WIDTH) {
    posture = 'duo-unfolded-portrait';
  } else {
    posture =
      height <= DUO_LANDSCAPE_MAX_HEIGHT
        ? 'duo-unfolded-landscape'
        : 'desktop-wide';
  }

  const derivedHorizontal: UiSizeClass =
    width >= DUO_UNFOLDED_MIN_WIDTH ? 'regular' : 'compact';
  const derivedVertical: UiSizeClass =
    height <= DUO_COVER_MAX_HEIGHT ? 'compact' : 'regular';

  const horizontalSizeClass =
    nativeScene && nativeScene.horizontalSizeClass !== 'unspecified'
      ? nativeScene.horizontalSizeClass
      : derivedHorizontal;
  const verticalSizeClass =
    nativeScene && nativeScene.verticalSizeClass !== 'unspecified'
      ? nativeScene.verticalSizeClass
      : derivedVertical;

  const useRightRail =
    posture === 'duo-cover' || posture === 'duo-unfolded-landscape';
  const navigationRail: NavigationRailMode = useRightRail
    ? 'right-rail'
    : posture === 'desktop-wide'
      ? 'top'
      : 'bottom';

  return {
    width,
    height,
    posture,
    navigationRail,
    useRightRail,
    isCompactHeight:
      posture === 'duo-cover' || posture === 'duo-unfolded-landscape',
    isCoverScreen: posture === 'duo-cover',
    isUnfoldedDuo:
      posture === 'duo-unfolded-portrait' ||
      posture === 'duo-unfolded-landscape',
    splitMasterDetail: width >= SPLIT_MASTER_DETAIL_MIN_WIDTH,
    twoColumnRecords: posture === 'duo-unfolded-portrait',
    horizontalSizeClass,
    verticalSizeClass,
  };
}
