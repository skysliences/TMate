'use client';
import { harmony } from '@/lib/harmony-distribution';
import { harmonyNotify } from '@/lib/harmony-bridge';
import { LanguageProvider, useI18n, useLocaleFormat } from '@/lib/i18n';
import {
  displayError,
  translateDisplayError,
  type DisplayError,
} from '@/lib/localized-errors';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  BarChart3,
  Battery,
  Home,
  RefreshCw,
  Route,
  Settings2,
  ShieldCheck,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { GlassNavigation } from './glass-navigation';
import { LanguageMenu } from './language-menu';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Overview, BatteryView, NoData } from './data-views';
import { WeeklyReportView } from './weekly-report';
import { ConnectionSettings } from './connection-settings';
import { RecordList } from './record-list';
import { RecordDetail, RecordDetailPane, type Detail } from './record-detail';
import { useFoldableLayout } from './use-foldable-layout';
import { useKeyboardViewport } from './use-keyboard-viewport';
import { AppUpdateDialog } from './app-update-dialog';
import {
  api,
  connectionMode,
  isTmateCloudConnection,
  type Connection,
} from '@/lib/api';
import {
  checkForAppUpdate,
  getBundledAppInfo,
  getInstalledAppInfo,
  resolveUpdateServerUrl,
  supportsInAppUpdateCheck,
  type AppUpdateCheckResult,
  type InstalledAppInfo,
} from '@/lib/app-updater';
import { makeDemo, type Dashboard, type CarInfo } from '@/lib/data';
import { registerSummaryTool } from '@/lib/webmcp';
import { useDevicePreference } from '@/lib/preferences';
import { restoreDevice, deviceSession } from '@/lib/device-session';
import { tabDirection } from '@/lib/navigation-motion';
import { parseElectricityPrice } from '@/lib/electricity';
import { isIosApp } from '@/lib/native-transport';
import { saasLogout } from '@/lib/saas';
import { clearSavedConnection } from '@/lib/saved-connection';
import type { MapProvider, OsmStyle } from '@/lib/map-client';

declare global {
  interface Window {
    __TMATE_NATIVE_TAB_BAR__?: boolean;
    webkit?: {
      messageHandlers?: {
        tmateNativeNav?: {
          postMessage: (body: {
            tab: string;
            locked: boolean;
            canGoBack?: boolean;
            labels: Record<string, string>;
          }) => void;
        };
      };
    };
  }
}

const subscribeNoop = () => () => {};
const getNativeTabBarClient = () =>
  harmony ||
  isIosApp() ||
  (typeof window !== 'undefined' && window.__TMATE_NATIVE_TAB_BAR__ === true);
const getNativeTabBarServer = () => false;

const nav = [
  { id: 'overview', label: '概览', icon: Home },
  { id: 'drives', label: '行程', icon: Route },
  { id: 'charges', label: '充电', icon: Zap },
  { id: 'battery', label: '电池', icon: Battery },
  { id: 'stats', label: '统计', icon: BarChart3 },
  { id: 'settings', label: '设置', icon: Settings2 },
];
const demoCars = [makeDemo(1).car, makeDemo(2).car];

export default function VoltLogApp() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            gcTime: 300000,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <Application />
      </LanguageProvider>
    </QueryClientProvider>
  );
}

function Application() {
  const { language, t } = useI18n();
  const [startupLanguage] = useState(language);
  const { dateLabel } = useLocaleFormat();
  const client = useQueryClient();
  const workspaceRef = useRef<HTMLElement | null>(null);
  const layout = useFoldableLayout();
  const keyboardHeight = useKeyboardViewport();
  const [navigation, setNavigation] = useState({
    tab: 'overview',
    direction: 1,
  });
  const tab = navigation.tab;
  const setTab = useCallback((next: string) => {
    setNavigation((previous) =>
      previous.tab === next
        ? previous
        : {
            tab: next,
            direction: tabDirection(previous.tab, next),
          },
    );
    if (workspaceRef.current) workspaceRef.current.scrollTop = 0;
    if (typeof window !== 'undefined' && window.scrollY > 0)
      window.scrollTo({ top: 0 });
  }, []);
  const [days, setDays] = useState('30');
  const [carId, setCarId] = useState(1);
  const [cars, setCars] = useState<CarInfo[]>([]);
  const [booting, setBooting] = useState(true);
  const [localService, setLocalService] = useState(false);
  const [demoPreview, setDemoPreview] = useState(false);
  const [pairingEnabled, setPairingEnabled] = useState(false);
  const [connectionNote, setConnectionNote] = useState<DisplayError>('');
  const [connection, setConnection] = useState<Connection | null>(null);
  const [modalDetail, setModalDetail] = useState<Detail | null>(null);
  const [splitDetail, setSplitDetail] = useState<Detail | null>(null);
  const [storedCurrency, setCurrency] = useDevicePreference(
    'voltlog-currency',
    'CNY',
  );
  const currency = storedCurrency.trim() || 'CNY';
  const [storedPrice, setPrice] = useDevicePreference(
    'tmate-electricity-price',
    '',
  );
  let electricityPrice: number | null = null;
  try {
    electricityPrice = parseElectricityPrice(storedPrice);
  } catch {
    /* Ignore malformed device preferences. */
  }
  const [storedMapProvider, setStoredMapProvider] = useDevicePreference(
    'tmate-map-provider',
    'osm',
  );
  const usingTmateCloud = isTmateCloudConnection(connection);
  const mapProvider: MapProvider = usingTmateCloud
    ? 'amap'
    : storedMapProvider === 'amap'
      ? 'amap'
      : 'osm';
  const [storedOsmStyle, setStoredOsmStyle] = useDevicePreference(
    'tmate-osm-style',
    'osm',
  );
  const osmStyle: OsmStyle = storedOsmStyle === 'voyager' ? 'voyager' : 'osm';
  const [amapKey, setAmapKey] = useDevicePreference('tmate-amap-key', '');
  const [autoCheckUpdate, setAutoCheckUpdate] = useDevicePreference(
    'tmate-auto-check-update',
    'on',
  );
  const [customUpdateServer, setCustomUpdateServer] = useDevicePreference(
    'tmate-update-server-url',
    '',
  );
  const [ignoredUpdateVersion, setIgnoredUpdateVersion] = useDevicePreference(
    'tmate-ignored-update-version',
    '',
  );
  const [appInfo, setAppInfo] = useState<InstalledAppInfo>(getBundledAppInfo);
  const [updateResult, setUpdateResult] = useState<AppUpdateCheckResult | null>(
    null,
  );
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateError, setUpdateError] = useState<DisplayError>('');
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const startupUpdateCheckedRef = useRef(false);

  const [refreshNote, setRefreshNote] = useState('');
  const mode = connectionMode(connection);
  const allowUpdateCheck = supportsInAppUpdateCheck(appInfo.platform);
  const effectiveDemoAccess = !localService || demoPreview;
  const effectiveUpdateServer = resolveUpdateServerUrl({
    customUrl: customUpdateServer,
    connection,
  });

  useEffect(() => {
    let active = true;
    void getInstalledAppInfo().then((info) => {
      if (active) setAppInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const runUpdateCheck = useCallback(
    async (options: { manual?: boolean; serverOverride?: string } = {}) => {
      const info = await getInstalledAppInfo();
      setAppInfo(info);
      if (!supportsInAppUpdateCheck(info.platform)) {
        return;
      }
      setUpdateChecking(true);
      setUpdateError('');
      try {
        const serverBaseUrl =
          options.serverOverride !== undefined
            ? resolveUpdateServerUrl({
                customUrl: options.serverOverride,
                connection,
              })
            : effectiveUpdateServer;
        const result = await checkForAppUpdate({
          serverBaseUrl,
          platform: info.platform,
          version: info.version,
          buildNumber: info.buildNumber,
        });
        setUpdateResult(result);
        if (result.hasUpdate && result.latest) {
          const shouldPopup =
            options.manual ||
            result.forceUpdate ||
            result.latest.version !== ignoredUpdateVersion;
          if (shouldPopup) setUpdateDialogOpen(true);
        }
      } catch (err) {
        if (options.manual) {
          setUpdateError(displayError(err, '检查更新失败，请稍后重试'));
        }
      } finally {
        setUpdateChecking(false);
      }
    },
    [connection, effectiveUpdateServer, ignoredUpdateVersion],
  );

  useEffect(() => {
    if (
      booting ||
      !allowUpdateCheck ||
      autoCheckUpdate !== 'on' ||
      startupUpdateCheckedRef.current
    ) {
      return;
    }
    startupUpdateCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      void runUpdateCheck({ manual: false });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [booting, allowUpdateCheck, autoCheckUpdate, runUpdateCheck]);
  const query = useQuery({
    queryKey: ['dashboard', connection?.session, demoPreview, carId, days],
    enabled:
      !booting && cars.length > 0 && (effectiveDemoAccess || !!connection),
    queryFn: async ({ signal }) =>
      connection
        ? api<Dashboard>(
            connection,
            `/cars/${carId}/dashboard?days=${days}`,
            signal,
          )
        : makeDemo(carId),
    staleTime: 30000,
    refetchInterval: connection ? 60000 : false,
  });
  // Native App and NAS pages never show example vehicles automatically while waiting
  // for connection, unless the user explicitly enters offline demo preview.
  const data =
    query.data ??
    (!booting && !connection && effectiveDemoAccess ? makeDemo(carId) : null);
  const selected = cars.find((c) => c.id === carId);
  const snapshot = useRef({
    data,
    days: Number(days),
    demo: !connection,
    stale: query.isError,
  });
  useEffect(() => {
    snapshot.current = {
      data,
      days: Number(days),
      demo: !connection,
      stale: query.isError,
    };
  }, [data, days, connection, query.isError]);
  useEffect(
    () => (harmony ? undefined : registerSummaryTool(() => snapshot.current)),
    [],
  );
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const timer = setTimeout(() => controller.abort(), 20000);
    void restoreDevice(controller.signal, startupLanguage)
      .then((result) => {
        if (!mounted) return;
        client.clear();
        setLocalService(result.local);
        setPairingEnabled(result.pairingEnabled === true);
        setConnectionNote(result.error || '');
        if (result.connection) {
          setConnection(result.connection);
          setCars(result.cars || []);
          setCarId(result.cars?.[0]?.id ?? 1);
        } else {
          setCars(result.local ? [] : demoCars);
          if (result.local) setTab('settings');
        }
      })
      .catch(() => {
        if (!mounted) return;
        setLocalService(true);
        setCars([]);
        setTab('settings');
        setConnectionNote('连接超时，请刷新或重新连接');
      })
      .finally(() => {
        clearTimeout(timer);
        if (mounted) setBooting(false);
      });
    return () => {
      mounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [client, setTab, startupLanguage]);

  function connect(c: Connection, list: CarInfo[]) {
    client.clear();
    setModalDetail(null);
    setSplitDetail(null);
    setDemoPreview(false);
    setConnection(c);
    setCars(list);
    setCarId(list[0]?.id ?? 1);
    setTab('overview');
    setRefreshNote('');
    setConnectionNote('');
  }

  // Only a user action can open sample data on a device awaiting a connection.
  // Taps, drag gestures and native tabs must land on the requested page.
  const navigate = useCallback(
    (next: string) => {
      if (booting || !nav.some((item) => item.id === next)) return;
      setModalDetail(null);
      if (next !== 'settings' && !connection && !effectiveDemoAccess) {
        client.clear();
        setSplitDetail(null);
        setDemoPreview(true);
        setCars(demoCars);
        setCarId(1);
        setRefreshNote('');
        setConnectionNote('');
      }
      setTab(next);
    },
    [booting, client, connection, effectiveDemoAccess, setTab],
  );

  function exitDemoPreview() {
    client.clear();
    setModalDetail(null);
    setSplitDetail(null);
    setDemoPreview(false);
    setCars([]);
    setCarId(1);
    setTab('settings');
    setRefreshNote('');
    setConnectionNote('');
  }

  async function disconnect() {
    if (connection?.auth === 'cookie') {
      try {
        await deviceSession('DELETE');
      } catch {
        setConnectionNote('退出失败，请检查网络后重试');
        return;
      }
    } else if (connection?.mode === 'saas') {
      await saasLogout(connection.base, connection.key);
    }
    clearSavedConnection();
    client.clear();
    setModalDetail(null);
    setSplitDetail(null);
    setDemoPreview(false);
    setConnection(null);
    setCars(localService ? [] : demoCars);
    if (localService) setTab('settings');
    setCarId(1);
    setRefreshNote('');
    setConnectionNote('');
  }

  function chooseCar(id: number) {
    setModalDetail(null);
    setSplitDetail(null);
    setCarId(id);
    setRefreshNote('');
  }

  async function refresh() {
    setRefreshNote('');
    const result = await query.refetch();
    if (!result.isError)
      setRefreshNote(connection ? '数据已刷新' : '演示数据已刷新');
    await Promise.all([
      client.invalidateQueries({ queryKey: ['records'] }),
      client.invalidateQueries({ queryKey: ['weekly-report'] }),
    ]);
  }

  const statusPillLabel = booting
    ? t('正在连接')
    : !connection
      ? localService
        ? demoPreview
          ? t('演示预览')
          : t('待连接')
        : t('演示数据')
      : mode === 'grafana'
        ? t('Grafana 直连')
        : mode === 'saas'
          ? t('云服务')
          : t('已连接');

  const nativeTabBar = useSyncExternalStore(
    subscribeNoop,
    getNativeTabBarClient,
    getNativeTabBarServer,
  );

  const modalDetailOpen = Boolean(modalDetail);

  const openRecordDetail = useCallback(
    (next: Detail) => {
      const canShowInline =
        layout.splitMasterDetail &&
        ((tab === 'drives' && next.type === 'drive') ||
          (tab === 'charges' && next.type === 'charge'));
      if (canShowInline) {
        setSplitDetail(next);
        setModalDetail(null);
      } else {
        setModalDetail(next);
      }
    },
    [layout.splitMasterDetail, tab],
  );

  useEffect(() => {
    if (!nativeTabBar || typeof window === 'undefined') return;
    if (harmony) {
      if (window.tmateHarmony)
        harmonyNotify('navigation', {
          tab,
          locked: booting,
          detail: modalDetailOpen,
          labels: nav.map(({ label }) => t(label)),
        });
      return;
    }
    window.webkit?.messageHandlers?.tmateNativeNav?.postMessage({
      tab,
      locked: booting,
      canGoBack: modalDetailOpen,
      labels: Object.fromEntries([
        ...nav.map(({ id, label }) => [id, t(label)]),
        ['back', t('返回')],
        ['backHint', t('关闭详情并返回主页面')],
      ]),
    });
  }, [nativeTabBar, tab, booting, modalDetailOpen, t]);

  useEffect(() => {
    if (!nativeTabBar || typeof window === 'undefined') return;
    const onNativeSelect = (event: Event) => {
      const next = (event as CustomEvent<{ tab?: string }>).detail?.tab;
      if (next) navigate(next);
    };
    const onNativeBack = () => {
      setModalDetail(null);
    };
    window.addEventListener('tmate:native-tab-select', onNativeSelect);
    window.addEventListener('tmate:native-back', onNativeBack);
    return () => {
      window.removeEventListener('tmate:native-tab-select', onNativeSelect);
      window.removeEventListener('tmate:native-back', onNativeBack);
    };
  }, [nativeTabBar, navigate]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.halfFolded = layout.isHalfFolded
      ? 'true'
      : 'false';
    document.documentElement.dataset.hingeStatus = layout.hingeStatus;
  }, [layout.isHalfFolded, layout.hingeStatus]);

  return (
    <div
      className="app-shell"
      data-posture={layout.posture}
      data-hinge-status={layout.hingeStatus}
      data-half-folded={layout.isHalfFolded ? 'true' : 'false'}
      data-nav-rail={nativeTabBar ? 'native-ios' : layout.navigationRail}
      data-native-tab-bar={nativeTabBar ? 'true' : 'false'}
      data-keyboard-open={keyboardHeight !== undefined || undefined}
      style={
        keyboardHeight === undefined
          ? undefined
          : ({
              '--keyboard-viewport-height': `${keyboardHeight}px`,
            } as CSSProperties)
      }
      data-compact-height={layout.isCompactHeight ? 'true' : 'false'}
      data-split-master-detail={layout.splitMasterDetail ? 'true' : 'false'}
    >
      <Tabs
        value={tab}
        onValueChange={(v) => navigate(String(v))}
        className="app-tabs"
      >
        <header className="app-header">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="brand"
            aria-label={t('TMate 首页')}
          >
            <span className="brand-mark" aria-hidden="true" />
            TMate
          </button>
          {!nativeTabBar && (
            <GlassNavigation
              value={tab}
              onNavigate={navigate}
              disabled={booting}
              orientation={layout.useRightRail ? 'vertical' : 'horizontal'}
              canGoBack={modalDetailOpen}
              onBack={() => setModalDetail(null)}
            />
          )}
          <div className="header-right">
            <LanguageMenu />
            <button
              className={connection ? 'connected-pill' : 'demo-pill'}
              onClick={() => setTab('settings')}
            >
              <ShieldCheck size={14} />
              <span className="header-status-label">{statusPillLabel}</span>
            </button>
            {nativeTabBar && (
              <button
                type="button"
                className={`header-settings-btn${tab === 'settings' ? ' is-active' : ''}`}
                onClick={() => {
                  setModalDetail(null);
                  setTab('settings');
                }}
                aria-label={t('设置')}
                title={t('设置')}
                aria-pressed={tab === 'settings'}
              >
                <Settings2 size={16} />
              </button>
            )}
          </div>
        </header>
        <main ref={workspaceRef} className="workspace">
          {booting ? (
            <div className="connection-intro panel" aria-live="polite">
              <RefreshCw className="refresh-spin" size={24} />
              <h2>{t('正在连接数据源')}</h2>
              <p className="subtle">{t('检查此设备的连接状态…')}</p>
            </div>
          ) : (
            <>
              <div
                className={`page-heading${tab === 'settings' ? ' is-settings' : ''}`}
              >
                <div>
                  <h1>
                    {tab === 'overview'
                      ? t('车辆概览')
                      : t(nav.find((n) => n.id === tab)?.label ?? '')}
                  </h1>
                  <div className="car-picker">
                    {cars.length > 0 && (
                      <Select
                        value={String(carId)}
                        onValueChange={(v) => v && chooseCar(Number(v))}
                      >
                        <SelectTrigger aria-label={t('切换车辆')}>
                          <SelectValue>
                            {selected &&
                              (connection
                                ? selected.name
                                : t(selected.name))}{' '}
                            · Model {selected?.model}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent
                          align="start"
                          alignItemWithTrigger={false}
                        >
                          {cars.map((c) => (
                            <SelectItem key={c.id} value={String(c.id)}>
                              {connection ? c.name : t(c.name)} · Model{' '}
                              {c.model}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <span className="car-trim">
                      {selected &&
                        (connection ? selected.trim : t(selected.trim))}
                    </span>
                  </div>
                </div>
                <div
                  className={`heading-actions${tab === 'settings' ? ' is-hidden' : ''}`}
                  aria-hidden={tab === 'settings'}
                >
                  {tab !== 'stats' && (
                    <Select value={days} onValueChange={(v) => v && setDays(v)}>
                      <SelectTrigger
                        aria-label={t('统计时间范围')}
                        tabIndex={tab === 'settings' ? -1 : undefined}
                      >
                        <SelectValue>{t('最近 {0} 天', days)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {['7', '30', '90'].map((d) => (
                          <SelectItem key={d} value={d}>
                            {t('最近 {0} 天', d)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={refresh}
                    disabled={query.isFetching || !cars.length}
                    tabIndex={tab === 'settings' ? -1 : undefined}
                    aria-label={t('刷新数据')}
                  >
                    <RefreshCw
                      size={17}
                      className={query.isFetching ? 'refresh-spin' : ''}
                    />
                  </Button>
                </div>
              </div>
              <output className="refresh-status">{t(refreshNote)}</output>
              {connectionNote && (
                <p className="error-message" role="alert">
                  {translateDisplayError(connectionNote, language, t)}
                </p>
              )}
              {query.isError && tab !== 'settings' && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={18} />
                  <div>
                    {translateDisplayError(query.error, language, t)}
                    {data && (
                      <p>{t('当前展示上次成功读取的数据，请稍后刷新。')}</p>
                    )}
                  </div>
                  <Button variant="outline" onClick={() => setTab('settings')}>
                    {' '}
                    {t('检查连接')}{' '}
                  </Button>
                </div>
              )}
              {!data &&
                cars.length > 0 &&
                tab !== 'settings' &&
                query.isPending && (
                  <div
                    className="loading-grid"
                    aria-label={t('正在读取车辆数据')}
                  >
                    <Skeleton className="h-80" />
                    <Skeleton className="h-80" />
                  </div>
                )}
              {!cars.length && tab !== 'settings' && (
                <NoData
                  title={t('还没有车辆')}
                  note={t(
                    '数据源已连接，但尚未读取到车辆记录。完成车辆采集后，请在设置重新连接。',
                  )}
                />
              )}
              <div
                className="tab-stage"
                style={
                  { '--page-direction': navigation.direction } as CSSProperties
                }
              >
                {data && cars.length > 0 && (
                  <>
                    <TabsContent value="overview">
                      <Overview
                        electricityPrice={electricityPrice}
                        data={data}
                        days={Number(days)}
                        currency={currency}
                        onNavigate={navigate}
                        onDrive={(record) =>
                          setModalDetail({ type: 'drive', record })
                        }
                        onCharge={(record) =>
                          setModalDetail({ type: 'charge', record })
                        }
                      />
                    </TabsContent>
                    <TabsContent value="drives">
                      <RecordList
                        electricityPrice={electricityPrice}
                        kind="drives"
                        data={data}
                        days={Number(days)}
                        connection={connection}
                        currency={currency}
                        onDetail={openRecordDetail}
                        splitDetail={layout.splitMasterDetail}
                        selectedDetail={splitDetail}
                        renderDetailPane={(active) => (
                          <RecordDetailPane
                            kind="drives"
                            detail={active}
                            connection={connection}
                            carId={carId}
                            currency={currency}
                            electricityPrice={electricityPrice}
                            mapProvider={mapProvider}
                            osmStyle={osmStyle}
                            amapKey={amapKey}
                          />
                        )}
                      />
                    </TabsContent>
                    <TabsContent value="charges">
                      <RecordList
                        electricityPrice={electricityPrice}
                        kind="charges"
                        data={data}
                        days={Number(days)}
                        connection={connection}
                        currency={currency}
                        onDetail={openRecordDetail}
                        splitDetail={layout.splitMasterDetail}
                        selectedDetail={splitDetail}
                        renderDetailPane={(active) => (
                          <RecordDetailPane
                            kind="charges"
                            detail={active}
                            connection={connection}
                            carId={carId}
                            currency={currency}
                            electricityPrice={electricityPrice}
                            mapProvider={mapProvider}
                            osmStyle={osmStyle}
                            amapKey={amapKey}
                          />
                        )}
                      />
                    </TabsContent>
                    <TabsContent value="battery">
                      <BatteryView data={data} days={Number(days)} />
                    </TabsContent>
                    <TabsContent value="stats">
                      <WeeklyReportView
                        data={data}
                        connection={connection}
                        currency={currency}
                        electricityPrice={electricityPrice}
                        onDrive={(record) =>
                          setModalDetail({ type: 'drive', record })
                        }
                      />
                    </TabsContent>
                  </>
                )}
                <TabsContent value="settings">
                  <ConnectionSettings
                    electricityPrice={storedPrice}
                    onElectricityPrice={setPrice}
                    mapProvider={mapProvider}
                    onMapProvider={setStoredMapProvider}
                    osmStyle={osmStyle}
                    onOsmStyle={(next) => {
                      setStoredOsmStyle(next);
                    }}
                    amapKey={amapKey}
                    onAmapKey={setAmapKey}
                    pairingEnabled={pairingEnabled}
                    localService={localService}
                    demoPreview={demoPreview}
                    onEnterDemo={
                      localService && !connection
                        ? () => navigate('overview')
                        : undefined
                    }
                    onExitDemo={
                      localService && !connection && demoPreview
                        ? exitDemoPreview
                        : undefined
                    }
                    connection={connection}
                    onConnect={connect}
                    onDisconnect={disconnect}
                    currency={currency}
                    onCurrency={setCurrency}
                    appInfo={appInfo}
                    allowUpdateCheck={allowUpdateCheck}
                    autoCheckUpdate={autoCheckUpdate === 'on'}
                    onAutoCheckUpdate={
                      allowUpdateCheck
                        ? (enabled) =>
                            setAutoCheckUpdate(enabled ? 'on' : 'off')
                        : undefined
                    }
                    customUpdateServer={customUpdateServer}
                    effectiveUpdateServer={effectiveUpdateServer}
                    onCustomUpdateServer={
                      allowUpdateCheck ? setCustomUpdateServer : undefined
                    }
                    updateResult={allowUpdateCheck ? updateResult : null}
                    updateChecking={allowUpdateCheck ? updateChecking : false}
                    updateError={allowUpdateCheck ? updateError : ''}
                    onCheckUpdate={
                      allowUpdateCheck
                        ? (override) =>
                            void runUpdateCheck({
                              manual: true,
                              serverOverride: override,
                            })
                        : undefined
                    }
                    onOpenUpdateDialog={
                      allowUpdateCheck
                        ? () => setUpdateDialogOpen(true)
                        : undefined
                    }
                  />
                </TabsContent>
              </div>
              <footer className="page-footer">
                <span>
                  <span
                    className={`connection-dot ${connection ? 'is-connected' : ''}`}
                  />
                  {!connection
                    ? localService
                      ? demoPreview
                        ? t('离线演示预览 · 未连接车辆')
                        : t('TMate · 等待连接数据源')
                      : t('演示模式 · 未连接车辆')
                    : mode === 'grafana'
                      ? t('Grafana 直连 · 每 60 秒刷新')
                      : mode === 'saas'
                        ? data?.status.live
                          ? t('TMate 云服务实时 · 每 60 秒刷新')
                          : t('TMate 云服务 · 每 60 秒刷新')
                        : data?.status.live
                          ? t('MQTT 已连接 · 每 60 秒刷新')
                          : t('历史记录 · 每 60 秒刷新')}
                  {connection &&
                    data?.asOf &&
                    t(' · 读取于 {0}', dateLabel(data.asOf, true))}
                </span>
                <span>
                  TMate <span className="footer-divider">/</span> Powered by
                  TeslaMate
                </span>
              </footer>
              {connection && data && tab === 'overview' && (
                <p className="freshness-note">
                  {data.status.live
                    ? t(
                        '实时状态可能包含保留消息；车辆休眠时数据不会持续更新。',
                      )
                    : mode === 'grafana'
                      ? t(
                          '电量记录时间：{0}。当前直接读取你的 Grafana / TeslaMate 历史记录。',
                          data.status.updatedAt
                            ? dateLabel(data.status.updatedAt, true)
                            : t('未提供'),
                        )
                      : t(
                          '电量记录时间：{0}。连接实时通道可补充锁车、胎压与哨兵状态。',
                          data.status.updatedAt
                            ? dateLabel(data.status.updatedAt, true)
                            : t('未提供'),
                        )}
                </p>
              )}
            </>
          )}
        </main>
      </Tabs>
      <RecordDetail
        electricityPrice={electricityPrice}
        detail={modalDetail}
        onClose={() => setModalDetail(null)}
        connection={connection}
        carId={carId}
        currency={currency}
        mapProvider={mapProvider}
        osmStyle={osmStyle}
        amapKey={amapKey}
      />
      {allowUpdateCheck && (
        <AppUpdateDialog
          result={updateResult}
          open={updateDialogOpen}
          onClose={() => setUpdateDialogOpen(false)}
          onSkipVersion={(ver) => setIgnoredUpdateVersion(ver)}
        />
      )}
    </div>
  );
}
