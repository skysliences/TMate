import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { classifyViewportLayout } from './foldable-layout.ts';

void test('classifies iPhone Duo 5.4" outer cover screen (~466x678pt) with right sidebar', () => {
  const layout = classifyViewportLayout(466, 678);
  assert.equal(layout.posture, 'duo-cover');
  assert.equal(layout.navigationRail, 'right-rail');
  assert.equal(layout.useRightRail, true);
  assert.equal(layout.isCoverScreen, true);
  assert.equal(layout.isCompactHeight, true);
  assert.equal(layout.isUnfoldedDuo, false);
  assert.equal(layout.splitMasterDetail, false);
  assert.equal(layout.twoColumnRecords, false);
  assert.equal(layout.horizontalSizeClass, 'compact');
  assert.equal(layout.verticalSizeClass, 'compact');
});

void test('classifies classic tall iPhone (430x932pt) with bottom bar and no cover mode', () => {
  const layout = classifyViewportLayout(430, 932);
  assert.equal(layout.posture, 'compact-phone');
  assert.equal(layout.navigationRail, 'bottom');
  assert.equal(layout.useRightRail, false);
  assert.equal(layout.isCoverScreen, false);
  assert.equal(layout.isCompactHeight, false);
  assert.equal(layout.splitMasterDetail, false);
  assert.equal(layout.twoColumnRecords, false);
});

void test('classifies iPhone Duo 7.6" unfolded portrait (~626x890pt) as 2-column foldable layout with bottom bar', () => {
  const layout = classifyViewportLayout(626, 890);
  assert.equal(layout.posture, 'duo-unfolded-portrait');
  assert.equal(layout.navigationRail, 'bottom');
  assert.equal(layout.useRightRail, false);
  assert.equal(layout.isUnfoldedDuo, true);
  assert.equal(layout.twoColumnRecords, true);
  assert.equal(layout.splitMasterDetail, false);
  assert.equal(layout.isCompactHeight, false);
  assert.equal(layout.horizontalSizeClass, 'regular');
});

void test('classifies iPhone Duo 7.6" unfolded landscape (~890x626pt) as Master-Detail split view with right sidebar', () => {
  const layout = classifyViewportLayout(890, 626);
  assert.equal(layout.posture, 'duo-unfolded-landscape');
  assert.equal(layout.navigationRail, 'right-rail');
  assert.equal(layout.useRightRail, true);
  assert.equal(layout.isUnfoldedDuo, true);
  assert.equal(layout.isHalfFolded, false);
  assert.equal(layout.isCompactHeight, true);
  assert.equal(layout.splitMasterDetail, true);
  assert.equal(layout.twoColumnRecords, false);
  assert.equal(layout.horizontalSizeClass, 'regular');
  assert.equal(layout.verticalSizeClass, 'compact');

  const halfFolded = classifyViewportLayout(951, 669, {
    width: 951,
    height: 669,
    horizontalSizeClass: 'regular',
    verticalSizeClass: 'compact',
    isLandscape: true,
    hingeStatus: 'partiallyOpen',
    hingeAngle: 2.1,
  });
  assert.equal(halfFolded.posture, 'duo-half-folded');
  assert.equal(halfFolded.isHalfFolded, true);
  assert.equal(halfFolded.hingeStatus, 'partiallyOpen');
  assert.equal(halfFolded.useRightRail, true);
  assert.equal(halfFolded.splitMasterDetail, true);
});

void test('classifies iOS 27 split-view narrow column (340x890pt) and desktop wide (1280x800pt)', () => {
  const narrow = classifyViewportLayout(340, 890);
  assert.equal(narrow.posture, 'compact-narrow');
  assert.equal(narrow.navigationRail, 'bottom');
  assert.equal(narrow.useRightRail, false);
  assert.equal(narrow.splitMasterDetail, false);
  assert.equal(narrow.horizontalSizeClass, 'compact');

  const desktop = classifyViewportLayout(1280, 800);
  assert.equal(desktop.posture, 'desktop-wide');
  assert.equal(desktop.navigationRail, 'top');
  assert.equal(desktop.useRightRail, false);
  assert.equal(desktop.splitMasterDetail, true);
  assert.equal(desktop.isCompactHeight, false);
});

void test('respects native UIKit traitCollection size classes when provided by SceneDelegate', () => {
  const layout = classifyViewportLayout(626, 890, {
    width: 626,
    height: 890,
    horizontalSizeClass: 'regular',
    verticalSizeClass: 'regular',
    isLandscape: false,
  });
  assert.equal(layout.horizontalSizeClass, 'regular');
  assert.equal(layout.verticalSizeClass, 'regular');

  const fallback = classifyViewportLayout(0, Number.NaN);
  assert.equal(fallback.width, 390);
  assert.equal(fallback.height, 844);
  assert.equal(fallback.posture, 'compact-phone');
});

void test('iOS native project & stylesheets satisfy iPhone Duo adaptation contract', async () => {
  const plist = await readFile(
    new URL('../ios/App/App/Info.plist', import.meta.url),
    'utf8',
  );
  assert.match(plist, /<key>UIRequiresFullScreen<\/key>\s*<false\/>/);
  assert.match(
    plist,
    /<key>UIApplicationSupportsIndirectInputEvents<\/key>\s*<true\/>/,
  );
  assert.match(plist, /UIInterfaceOrientationLandscapeLeft/);
  assert.match(plist, /UIInterfaceOrientationLandscapeRight/);
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.match(plist, /<key>NSAllowsLocalNetworking<\/key>\s*<true\/>/);
  assert.match(plist, /<key>NSLocalNetworkUsageDescription<\/key>/);

  const privacy = await readFile(
    new URL('../ios/App/App/PrivacyInfo.xcprivacy', import.meta.url),
    'utf8',
  );
  assert.match(privacy, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  assert.match(privacy, /NSPrivacyAccessedAPICategoryUserDefaults/);
  assert.match(privacy, /<string>CA92\.1<\/string>/);

  const pbxproj = await readFile(
    new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url),
    'utf8',
  );
  assert.match(pbxproj, /TARGETED_DEVICE_FAMILY = "1,2";/);
  assert.match(pbxproj, /PrivacyInfo\.xcprivacy in Resources/);

  const sceneDelegate = await readFile(
    new URL('../ios/App/App/SceneDelegate.swift', import.meta.url),
    'utf8',
  );
  assert.match(sceneDelegate, /tmate:scene-geometry/);
  assert.match(sceneDelegate, /didUpdate previousCoordinateSpace/);
  assert.match(sceneDelegate, /class TMateTabBarController: UITabBarController/);
  assert.match(sceneDelegate, /tmateNativeNav/);
  assert.match(sceneDelegate, /sidebarBackButton/);
  assert.match(sceneDelegate, /tmate:native-back/);
  assert.match(sceneDelegate, /UIHingeInteraction/);
  assert.match(sceneDelegate, /partiallyOpen/);

  const css = await readFile(
    new URL('../app/globals.css', import.meta.url),
    'utf8',
  );
  assert.match(css, /env\(safe-area-inset-left\)/);
  assert.match(css, /env\(safe-area-inset-right\)/);
  assert.match(css, /\.records-split-layout/);
  assert.match(
    css,
    /\.app-shell\[data-half-folded='true'\]\s+\.records-split-layout[\s\S]*minmax\(0, 1fr\)\s+minmax\(0, 1fr\)/,
  );
  assert.match(
    css,
    /\.app-shell\[data-half-folded='true'\]\s+\.weekly-report-shell[\s\S]*minmax\(0, 1fr\)\s+minmax\(0, 1fr\)/,
  );
  assert.match(
    css,
    /\.record-sheet\s*>\s*\[data-slot='sheet-close'\][\s\S]*env\(safe-area-inset-right\)/,
  );

  const navCss = await readFile(
    new URL('../app/glass-navigation.css', import.meta.url),
    'utf8',
  );
  assert.match(navCss, /\.glass-nav\[data-orientation='vertical'\]/);
  assert.match(navCss, /grid-template-rows: repeat\(5, minmax\(0, 1fr\)\)/);

  const appSource = await readFile(
    new URL('../components/voltlog-app.tsx', import.meta.url),
    'utf8',
  );
  assert.match(appSource, /const \[modalDetail, setModalDetail\]/);
  assert.match(appSource, /const \[splitDetail, setSplitDetail\]/);
});
