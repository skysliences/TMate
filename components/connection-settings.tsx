'use client';
import { harmony, harmonyHttpsMessage } from '@/lib/harmony-distribution';
import { huaweiMapName } from '@/lib/harmony-map';
import { useI18n } from '@/lib/i18n';
import { useState, type CSSProperties, type SubmitEvent } from 'react';
import {
  Cable,
  Cloud,
  Database,
  Download,
  Eye,
  FileText,
  Link,
  MapPin,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import {
  allowVehicleAccess,
  hasNativePrivacy,
  showNativePolicy,
} from '@/lib/native-privacy';
import { PrivacyPolicyDialog } from './privacy-policy-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DEFAULT_SAAS_URL,
  api,
  connectionMode,
  isTmateCloudConnection,
  normalizeBase,
  normalizeGrafanaBase,
  resolveSaasBase,
  type Connection,
  type ConnectionMode,
} from '@/lib/api';
import type { CarInfo } from '@/lib/data';
import { discoverGrafanaDatasource, type GrafanaAuth } from '@/lib/grafana';
import { useDevicePreference } from '@/lib/preferences';
import { cookieConnection, deviceSession } from '@/lib/device-session';
import {
  DEFAULT_SERVER_URL,
  SAAS_API_URL,
  isNativeApp,
} from '@/lib/native-transport';
import { parseElectricityPrice } from '@/lib/electricity';
import { currencyPresets, formatCurrency } from '@/lib/locale-number';
import {
  displayError,
  translateDisplayError,
  type DisplayError,
} from '@/lib/localized-errors';
import { saasLogin } from '@/lib/saas';
import {
  clearSavedConnection,
  saveConnectionToDevice,
} from '@/lib/saved-connection';
import {
  isValidAmapKey,
  normalizeAmapKey,
  type MapProvider,
  type OsmStyle,
} from '@/lib/map-client';
import {
  APP_BUILD_NUMBER,
  APP_VERSION,
  DEFAULT_UPDATE_SERVER,
  normalizeUpdateServerBase,
  type AppUpdateCheckResult,
  type InstalledAppInfo,
} from '@/lib/app-updater';

export function ConnectionSettings({
  connection,
  onConnect,
  onDisconnect,
  currency,
  onCurrency,
  electricityPrice,
  onElectricityPrice,
  mapProvider,
  onMapProvider,
  osmStyle,
  onOsmStyle,
  amapKey,
  onAmapKey,
  localService = false,
  demoPreview = false,
  onEnterDemo,
  onExitDemo,
  pairingEnabled = false,
  appInfo,
  allowUpdateCheck = true,
  autoCheckUpdate = true,
  onAutoCheckUpdate,
  customUpdateServer = '',
  effectiveUpdateServer = DEFAULT_UPDATE_SERVER,
  onCustomUpdateServer,
  updateResult = null,
  updateChecking = false,
  updateError = '',
  onCheckUpdate,
  onOpenUpdateDialog,
}: {
  connection: Connection | null;
  onConnect: (c: Connection, cars: CarInfo[]) => void;
  onDisconnect: () => void | Promise<void>;
  currency: string;
  onCurrency: (v: string) => void;
  electricityPrice: string;
  onElectricityPrice: (v: string) => boolean;
  mapProvider: MapProvider;
  onMapProvider: (v: MapProvider) => boolean;
  osmStyle: OsmStyle;
  onOsmStyle: (v: OsmStyle) => void;
  amapKey: string;
  onAmapKey: (v: string) => boolean;
  localService?: boolean;
  demoPreview?: boolean;
  onEnterDemo?: () => void;
  onExitDemo?: () => void;
  pairingEnabled?: boolean;
  appInfo?: InstalledAppInfo;
  allowUpdateCheck?: boolean;
  autoCheckUpdate?: boolean;
  onAutoCheckUpdate?: (enabled: boolean) => void;
  customUpdateServer?: string;
  effectiveUpdateServer?: string;
  onCustomUpdateServer?: (url: string) => boolean;
  updateResult?: AppUpdateCheckResult | null;
  updateChecking?: boolean;
  updateError?: DisplayError;
  onCheckUpdate?: (serverOverride?: string) => void;
  onOpenUpdateDialog?: () => void;
}) {
  const { language, formatLocale, t } = useI18n();
  const [settingsTab, setSettingsTab] = useState<
    'source' | 'map' | 'display' | 'version'
  >('source');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [updateServerDraft, setUpdateServerDraft] = useState<string | null>(
    null,
  );
  const [updateServerMsg, setUpdateServerMsg] = useState('');
  const [updateServerErr, setUpdateServerErr] = useState('');
  const nativeApp = isNativeApp();
  const currentMode = connectionMode(connection);
  const usingTmateCloud = isTmateCloudConnection(connection);

  // Default to Grafana direct mode for mobile / standalone clients; keep self-hosted
  // server mode selected first only when opened directly on a local TMate NAS web page.
  const defaultTab: ConnectionMode =
    currentMode ?? (localService && !nativeApp ? 'server' : 'grafana');
  const [selectedMode, setSelectedMode] = useState<ConnectionMode | null>(null);
  const mode = selectedMode ?? defaultTab;

  // Grafana direct form state
  const [savedGrafanaUrl, saveGrafanaUrl] = useDevicePreference(
    'tmate-grafana-url',
    '',
  );
  const [grafanaUrlDraft, setGrafanaUrlDraft] = useState<string | null>(null);
  const grafanaUrl =
    grafanaUrlDraft ??
    (currentMode === 'grafana' ? connection?.base : undefined) ??
    savedGrafanaUrl;
  const [grafanaAuthType, setGrafanaAuthType] = useState<GrafanaAuth['type']>(
    connection?.grafana?.auth.type ?? 'basic',
  );
  const [grafanaUser, setGrafanaUser] = useState(
    connection?.grafana?.auth.type === 'basic'
      ? connection.grafana.auth.username
      : 'admin',
  );
  const [grafanaPass, setGrafanaPass] = useState('');
  const [grafanaToken, setGrafanaToken] = useState('');
  const [grafanaDsUid, setGrafanaDsUid] = useState(
    connection?.grafana?.datasource?.uid ?? '',
  );
  const [rememberGrafana, setRememberGrafana] = useState(
    nativeApp && !hasNativePrivacy(),
  );

  // Multi-tenant SaaS form state
  const defaultSaasUrl = SAAS_API_URL || DEFAULT_SAAS_URL;
  const [savedSaasUrl, saveSaasUrl] = useDevicePreference(
    'tmate-saas-url',
    defaultSaasUrl,
  );
  const [saasUrlDraft, setSaasUrlDraft] = useState<string | null>(null);
  const saasUrl =
    saasUrlDraft ??
    (currentMode === 'saas' ? connection?.base : undefined) ??
    (savedSaasUrl || defaultSaasUrl);
  const [saasAuthMode, setSaasAuthMode] = useState<'password' | 'token'>(
    'password',
  );
  const [saasAccount, setSaasAccount] = useState(
    connection?.account?.email ?? '',
  );
  const [saasPassword, setSaasPassword] = useState('');
  const [saasToken, setSaasToken] = useState('');
  const [rememberSaas, setRememberSaas] = useState(
    nativeApp && !hasNativePrivacy(),
  );

  // Legacy self-hosted TMate server form state
  const [savedBase, saveBase] = useDevicePreference('voltlog-service', '');
  const [baseDraft, setBase] = useState<string | null>(null);
  const base =
    baseDraft ??
    (currentMode === 'server' ? connection?.base : undefined) ??
    (nativeApp
      ? savedBase || DEFAULT_SERVER_URL
      : localService && typeof window !== 'undefined'
        ? window.location.origin
        : savedBase || DEFAULT_SERVER_URL);
  const [key, setKey] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DisplayError>('');

  // Electricity price state
  const [priceDraft, setPriceDraft] = useState<string | null>(null);
  const [savedPrice, setSavedPrice] = useState<number | null>();
  const [priceError, setPriceError] = useState('');
  const priceFormatter = new Intl.NumberFormat(formatLocale, {
    maximumFractionDigits: 4,
    useGrouping: false,
  });
  let displayedPrice = electricityPrice;
  try {
    const storedPrice = parseElectricityPrice(electricityPrice);
    displayedPrice =
      storedPrice === null ? '' : priceFormatter.format(storedPrice);
  } catch {
    // Keep an invalid stored value editable until the user replaces it.
  }

  // Optional user AMap key state
  const [amapDraft, setAmapDraft] = useState<string | null>(null);
  const [amapNote, setAmapNote] = useState('');
  const [amapError, setAmapError] = useState('');

  function switchMode(next: ConnectionMode) {
    setSelectedMode(next);
    setError('');
  }

  function savePrice(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedPrice(undefined);
    setPriceError('');
    try {
      const value = parseElectricityPrice(priceDraft ?? electricityPrice);
      if (!onElectricityPrice(value == null ? '' : String(value)))
        throw new Error('当前设备禁止保存本地设置，请允许站点存储后重试');
      setPriceDraft(null);
      setSavedPrice(value);
    } catch (err) {
      setPriceError(err instanceof Error ? err.message : '单价格式无效');
    }
  }

  function saveAmap(value: string) {
    setAmapNote('');
    setAmapError('');
    try {
      const normalized = normalizeAmapKey(value);
      // Only server and SaaS connections can supply an AMap key remotely.
      const keepServerMap =
        mapProvider === 'amap' && (currentMode === 'server' || currentMode === 'saas');
      const next = normalized || keepServerMap ? 'amap' : 'osm';
      if (!onAmapKey(normalized) || (next !== mapProvider && !onMapProvider(next)))
        throw new Error('当前设备禁止保存本地设置，请允许站点存储后重试');
      setAmapDraft(null);
      if (normalized) {
        setAmapNote('已保存高德 Web Key 并切换为高德地图（仅保存于当前设备）');
      } else if (keepServerMap) {
        setAmapNote('高德地图');
      } else {
        setAmapNote(harmony ? huaweiMapName(language) : '已清除本地高德 Key，地图使用开源底图');
      }
    } catch (err) {
      setAmapError(err instanceof Error ? err.message : '高德 Key 格式无效');
    }
  }

  async function connectGrafana(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const normalizedBase = normalizeGrafanaBase(grafanaUrl);
      let auth: GrafanaAuth;
      if (grafanaAuthType === 'token') {
        const token = grafanaToken.trim();
        if (!token) throw new Error('请输入 Grafana Service Account Token');
        auth = { type: 'token', token };
      } else if (grafanaAuthType === 'basic') {
        if (!grafanaUser.trim() || !grafanaPass)
          throw new Error('请输入 Grafana 用户名和密码');
        auth = {
          type: 'basic',
          username: grafanaUser.trim(),
          password: grafanaPass,
        };
      } else {
        auth = { type: 'none' };
      }

      if (!(await allowVehicleAccess(language))) return;
      const datasource = await discoverGrafanaDatasource(
        { base: normalizedBase, auth },
        controller.signal,
        grafanaDsUid.trim(),
      );
      const nextConnection: Connection = {
        mode: 'grafana',
        base: normalizedBase,
        key: '',
        session: Date.now(),
        grafana: { auth, datasource },
      };
      const result = await api<{ cars: CarInfo[] }>(
        nextConnection,
        '/cars',
        controller.signal,
      );
      if (!Array.isArray(result.cars))
        throw new Error('已连接 Grafana，但未读取到有效的 TeslaMate 车辆表');
      saveGrafanaUrl(normalizedBase);
      if (rememberGrafana) saveConnectionToDevice(nextConnection);
      else clearSavedConnection();
      setGrafanaPass('');
      setGrafanaToken('');
      onConnect(nextConnection, result.cars);
    } catch (err) {
      setError(displayError(err, 'Grafana 连接失败'));
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function connectSaas(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const normalizedBase = resolveSaasBase(saasUrl, defaultSaasUrl);
      if (!(await allowVehicleAccess(language))) return;
      let accessToken = '';
      let account: Connection['account'];
      if (saasAuthMode === 'password') {
        if (!saasAccount.trim() || !saasPassword)
          throw new Error('请输入云服务账号和密码');
        const loginResult = await saasLogin(
          {
            base: normalizedBase,
            account: saasAccount.trim(),
            password: saasPassword,
          },
          controller.signal,
        );
        accessToken = loginResult.accessToken;
        account = loginResult.account;
      } else {
        accessToken = saasToken.trim();
        if (accessToken.length < 16)
          throw new Error('请输入有效的云服务访问令牌');
      }

      const nextConnection: Connection = {
        mode: 'saas',
        base: normalizedBase,
        key: accessToken,
        session: Date.now(),
        account,
      };
      const result = await api<{ cars: CarInfo[] }>(
        nextConnection,
        '/cars',
        controller.signal,
      );
      if (!Array.isArray(result.cars))
        throw new Error('该云服务没有返回有效的车辆数据');
      saveSaasUrl(normalizedBase);
      setSaasUrlDraft(null);
      if (rememberSaas) saveConnectionToDevice(nextConnection);
      else clearSavedConnection();
      setSaasPassword('');
      setSaasToken('');
      onConnect(nextConnection, result.cars);
    } catch (err) {
      setError(displayError(err, 'TMate 云服务连接失败'));
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function connectServer(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      let c: Connection = {
        mode: 'server',
        base: normalizeBase(base),
        key: key.trim(),
        session: Date.now(),
      };
      if (c.key.length < 32)
        throw new Error('请输入至少 32 位的数据服务访问密钥');
      if (!(await allowVehicleAccess(language))) return;
      if (pairingEnabled && c.base === window.location.origin) {
        await deviceSession('POST', c.key);
        c = cookieConnection();
      }
      const result = await api<{ cars: CarInfo[] }>(c, '/cars');
      if (
        !Array.isArray(result.cars) ||
        result.cars.some(
          (car) => typeof car.id !== 'number' || typeof car.name !== 'string',
        )
      )
        throw new Error('该地址没有返回有效的 TMate 车辆数据');
      saveBase(c.base);
      clearSavedConnection();
      setKey('');
      onConnect(c, result.cars);
    } catch (err) {
      setError(displayError(err, '连接失败'));
    } finally {
      setBusy(false);
    }
  }

  const connectionTitle = !connection
    ? localService
      ? demoPreview
        ? t('演示预览模式')
        : t('待连接数据源')
      : t('演示模式')
    : currentMode === 'grafana'
      ? t('Grafana 已连接')
      : currentMode === 'saas'
        ? t('云服务已登录')
        : t('自建服务已连接');

  const connectionSubtitle = !connection
    ? demoPreview
      ? t('离线体验中')
      : t('未连接车辆')
    : currentMode === 'grafana'
      ? connection.grafana?.datasource?.name || connection.base
      : currentMode === 'saas'
        ? connection.account?.email || connection.base
        : connection.base;

  const settingsTabs = [
    { id: 'source', label: t('数据源'), icon: Cable },
    { id: 'map', label: t('地图'), icon: MapPin },
    { id: 'display', label: t('显示'), icon: SlidersHorizontal },
    {
      id: 'version',
      label: allowUpdateCheck || hasNativePrivacy() ? t('版本') : t('关于'),
      icon: Smartphone,
      badge: allowUpdateCheck && Boolean(updateResult?.hasUpdate),
    },
  ] as const;
  const activeSettingsIndex = Math.max(
    0,
    settingsTabs.findIndex((item) => item.id === settingsTab),
  );

  return (
    <div className="settings-shell">
      <div
        className="settings-top-tabs"
        role="tablist"
        aria-label={t('设置分类')}
        style={
          {
            '--settings-tab-index': activeSettingsIndex,
          } as CSSProperties
        }
      >
        <span className="settings-top-indicator" aria-hidden="true" />
        {settingsTabs.map((item) => {
          const Icon = item.icon;
          const active = settingsTab === item.id;
          return (
            <button
              key={item.id}
              id={`settings-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`settings-panel-${item.id}`}
              className={`settings-top-tab${active ? ' is-active' : ''}`}
              onClick={() => setSettingsTab(item.id)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
              {'badge' in item && item.badge && (
                <span
                  className="settings-tab-dot"
                  aria-label={t('有可用更新')}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="settings-tab-stage">
        {settingsTab === 'source' && (
          <div
            id="settings-panel-source"
            role="tabpanel"
            aria-labelledby="settings-tab-source"
            className="settings-tab-panel"
          >
            <section className="panel settings-panel">
              <div className="settings-status-bar">
                <span className="settings-status-left">
                  <span
                    className={`settings-status-dot${connection ? ' is-on' : ''}`}
                    aria-hidden="true"
                  />
                  <strong>{connectionTitle}</strong>
                </span>
                <span className="settings-status-meta">
                  {connectionSubtitle}
                </span>
              </div>

              {localService && !connection && (onEnterDemo || onExitDemo) && (
                <div className="settings-demo-bar">
                  <div className="settings-demo-copy">
                    <strong>
                      {demoPreview
                        ? t('正在浏览离线演示数据')
                        : t('暂未部署数据源？')}
                    </strong>
                    <span>
                      {demoPreview
                        ? t('随时可连接你自己的服务，或退出演示模式')
                        : t('未连接时，点击导航标签即可查看演示数据')}
                    </span>
                  </div>
                  {demoPreview && onExitDemo ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onExitDemo}
                    >
                      {' '}
                      {t('退出演示')}{' '}
                    </Button>
                  ) : onEnterDemo ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onEnterDemo}
                    >
                      <Eye size={14} /> {t('预览演示')}{' '}
                    </Button>
                  ) : null}
                </div>
              )}

              <div
                className="mode-switcher"
                role="tablist"
                aria-label={t('选择数据源连接方式')}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'grafana'}
                  className={mode === 'grafana' ? 'is-active' : ''}
                  onClick={() => switchMode('grafana')}
                >
                  <Database size={14} />
                  <span>Grafana</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'saas'}
                  className={mode === 'saas' ? 'is-active' : ''}
                  onClick={() => switchMode('saas')}
                >
                  <Cloud size={14} />
                  <span>{t('云服务')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'server'}
                  className={mode === 'server' ? 'is-active' : ''}
                  onClick={() => switchMode('server')}
                >
                  <Server size={14} />
                  <span>{t('自建')}</span>
                </button>
              </div>

              {mode === 'grafana' && (
                <form className="connect-form" onSubmit={connectGrafana}>
                  <label htmlFor="grafana-url">{t('Grafana 地址')}</label>
                  <Input
                    id="grafana-url"
                    type="url"
                    required
                    placeholder="https://grafana.example.com"
                    value={grafanaUrl}
                    onChange={(e) => setGrafanaUrlDraft(e.target.value)}
                    autoComplete="url"
                  />
                  {/^http:/i.test(grafanaUrl.trim()) ? (
                    <p className="field-help">
                      {t(harmony ? harmonyHttpsMessage : '明文 HTTP 仅建议局域网使用')}
                    </p>
                  ) : !nativeApp ? (
                    <p className="field-help">
                      {t(
                        '支持 /grafana 子路径 · 网页受 CORS 限制，建议 App 直连',
                      )}
                    </p>
                  ) : null}

                  <fieldset className="auth-fieldset">
                    <legend>{t('认证方式')}</legend>
                    <div className="auth-pills">
                      {(
                        [
                          ['basic', t('账号密码')],
                          ['token', 'API Token'],
                          ['none', t('免认证')],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={grafanaAuthType === value}
                          className={
                            grafanaAuthType === value ? 'is-active' : ''
                          }
                          onClick={() => {
                            setGrafanaAuthType(value);
                            setError('');
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  {grafanaAuthType === 'basic' && (
                    <>
                      <label htmlFor="grafana-user">{t('用户名')}</label>
                      <Input
                        id="grafana-user"
                        type="text"
                        required
                        value={grafanaUser}
                        onChange={(e) => setGrafanaUser(e.target.value)}
                        placeholder="admin"
                        autoComplete="username"
                      />
                      <label htmlFor="grafana-pass">{t('密码')}</label>
                      <Input
                        id="grafana-pass"
                        type="password"
                        required
                        value={grafanaPass}
                        onChange={(e) => setGrafanaPass(e.target.value)}
                        placeholder={t('Grafana 密码')}
                        autoComplete="current-password"
                      />
                    </>
                  )}

                  {grafanaAuthType === 'token' && (
                    <>
                      <label htmlFor="grafana-token">
                        Service Account Token
                      </label>
                      <Input
                        id="grafana-token"
                        type="password"
                        required
                        value={grafanaToken}
                        onChange={(e) => setGrafanaToken(e.target.value)}
                        placeholder="glsa_..."
                        autoComplete="off"
                      />
                      <p className="field-help">
                        {t('推荐只读 Viewer 角色 Token')}
                      </p>
                    </>
                  )}

                  {grafanaAuthType === 'none' && (
                    <p className="field-help">
                      {t('适用于开启匿名访问的内网 Grafana')}
                    </p>
                  )}

                  <details className="advanced-fields">
                    <summary>{t('数据源 UID（可选）')}</summary>
                    <label htmlFor="grafana-ds-uid">
                      {t('PostgreSQL 数据源 UID')}
                    </label>
                    <Input
                      id="grafana-ds-uid"
                      type="text"
                      value={grafanaDsUid}
                      onChange={(e) => setGrafanaDsUid(e.target.value)}
                      placeholder={t('留空自动探测')}
                      autoComplete="off"
                    />
                  </details>

                  <label className="remember-toggle">
                    <input
                      type="checkbox"
                      checked={rememberGrafana}
                      onChange={(e) => setRememberGrafana(e.target.checked)}
                    />
                    <span>{t('记住此连接')}</span>
                  </label>

                  {error && (
                    <p role="alert" className="error-message">
                      {translateDisplayError(error, language, t)}
                    </p>
                  )}
                  <div className="form-actions">
                    <Button type="submit" disabled={busy}>
                      <Link size={16} />
                      {busy
                        ? t('正在连接…')
                        : currentMode === 'grafana'
                          ? t('更新连接')
                          : t('连接 Grafana')}
                    </Button>
                    {connection && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onDisconnect}
                      >
                        {localService ? t('断开') : t('断开演示')}
                      </Button>
                    )}
                  </div>
                </form>
              )}

              {mode === 'saas' && (
                <form className="connect-form" onSubmit={connectSaas}>
                  <label htmlFor="saas-url">
                    {t('云服务地址（留空默认 {0}）', defaultSaasUrl)}
                  </label>
                  <Input
                    id="saas-url"
                    type="url"
                    placeholder={defaultSaasUrl}
                    value={saasUrl}
                    onChange={(e) => setSaasUrlDraft(e.target.value)}
                    autoComplete="url"
                  />

                  {harmony && /^http:/i.test(saasUrl.trim()) && (
                    <p className="field-help">{t(harmonyHttpsMessage)}</p>
                  )}
                  <fieldset className="auth-fieldset">
                    <legend>{t('登录方式')}</legend>
                    <div className="auth-pills">
                      <button
                        type="button"
                        aria-pressed={saasAuthMode === 'password'}
                        className={
                          saasAuthMode === 'password' ? 'is-active' : ''
                        }
                        onClick={() => {
                          setSaasAuthMode('password');
                          setError('');
                        }}
                      >
                        {' '}
                        {t('账号密码')}{' '}
                      </button>
                      <button
                        type="button"
                        aria-pressed={saasAuthMode === 'token'}
                        className={saasAuthMode === 'token' ? 'is-active' : ''}
                        onClick={() => {
                          setSaasAuthMode('token');
                          setError('');
                        }}
                      >
                        {' '}
                        {t('访问令牌')}{' '}
                      </button>
                    </div>
                  </fieldset>

                  {saasAuthMode === 'password' ? (
                    <>
                      <label htmlFor="saas-account">{t('账号')}</label>
                      <Input
                        id="saas-account"
                        type="text"
                        required
                        value={saasAccount}
                        onChange={(e) => setSaasAccount(e.target.value)}
                        placeholder={t('邮箱或手机号')}
                        autoComplete="username"
                      />
                      <label htmlFor="saas-password">{t('密码')}</label>
                      <Input
                        id="saas-password"
                        type="password"
                        required
                        value={saasPassword}
                        onChange={(e) => setSaasPassword(e.target.value)}
                        placeholder={t('登录密码')}
                        autoComplete="current-password"
                      />
                    </>
                  ) : (
                    <>
                      <label htmlFor="saas-token">{t('访问令牌')}</label>
                      <Input
                        id="saas-token"
                        type="password"
                        required
                        value={saasToken}
                        onChange={(e) => setSaasToken(e.target.value)}
                        placeholder={t('粘贴控制台令牌')}
                        autoComplete="off"
                      />
                    </>
                  )}

                  <label className="remember-toggle">
                    <input
                      type="checkbox"
                      checked={rememberSaas}
                      onChange={(e) => setRememberSaas(e.target.checked)}
                    />
                    <span>{t('保持登录状态')}</span>
                  </label>

                  {error && (
                    <p role="alert" className="error-message">
                      {translateDisplayError(error, language, t)}
                    </p>
                  )}
                  <div className="form-actions">
                    <Button type="submit" disabled={busy}>
                      <Cloud size={16} />
                      {busy
                        ? t('正在登录…')
                        : currentMode === 'saas'
                          ? t('重新登录')
                          : t('登录云服务')}
                    </Button>
                    {connection && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onDisconnect}
                      >
                        {' '}
                        {t('退出登录')}{' '}
                      </Button>
                    )}
                  </div>
                </form>
              )}

              {mode === 'server' &&
                (connection?.auth === 'cookie' ? (
                  <div className="device-connected">
                    <p className="field-help">
                      {t('已通过局域网配对连接（30 天有效）')}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onDisconnect}
                    >
                      {' '}
                      {t('退出此设备')}{' '}
                    </Button>
                  </div>
                ) : (
                  <form className="connect-form" onSubmit={connectServer}>
                    <label htmlFor="service-url">{t('服务地址')}</label>
                    <Input
                      id="service-url"
                      type="url"
                      required
                      placeholder="https://car.example.com"
                      value={base}
                      readOnly={localService && !nativeApp}
                      onChange={(e) => setBase(e.target.value)}
                      autoComplete="url"
                    />
                    {/^http:/i.test(base.trim()) && (
                      <p className="field-help">
                        {t(harmony ? harmonyHttpsMessage : '明文 HTTP 仅限局域网，外网请用 HTTPS')}
                      </p>
                    )}
                    <label htmlFor="service-key">
                      {t('访问密钥（API_KEY）')}
                    </label>
                    <Input
                      id="service-key"
                      type="password"
                      required
                      minLength={32}
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder={t('服务器 .env 中的 API_KEY')}
                      autoComplete="off"
                    />
                    {error && (
                      <p role="alert" className="error-message">
                        {translateDisplayError(error, language, t)}
                      </p>
                    )}
                    <div className="form-actions">
                      <Button type="submit" disabled={busy}>
                        <Link size={16} />
                        {busy
                          ? t('验证中…')
                          : currentMode === 'server'
                            ? t('更新连接')
                            : t('连接服务')}
                      </Button>
                      {(!nativeApp || DEFAULT_SERVER_URL) && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setBase(
                              nativeApp
                                ? DEFAULT_SERVER_URL
                                : window.location.origin,
                            )
                          }
                        >
                          {' '}
                          {t('填入当前地址')}{' '}
                        </Button>
                      )}
                      {connection && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={onDisconnect}
                        >
                          {' '}
                          {t('断开')}{' '}
                        </Button>
                      )}
                    </div>
                  </form>
                ))}

              <p className="settings-micro-note">
                <ShieldCheck size={14} />
                <span>{t('只读查询 · 不控车、不读取 Tesla 令牌')}</span>
              </p>
            </section>
          </div>
        )}

        {settingsTab === 'map' && (
          <div
            id="settings-panel-map"
            role="tabpanel"
            aria-labelledby="settings-tab-map"
            className="settings-tab-panel"
          >
            <section className="panel settings-panel">
              {usingTmateCloud ? (
                <>
                  <div className="settings-label">
                    <span>{t('行程底图')}</span>
                    <span className="settings-inline-value">
                      {t('高德地图（TMate 云托管）')}
                    </span>
                  </div>
                  <div className="settings-label">
                    <span>{t('密钥来源')}</span>
                    <span className="settings-inline-value">
                      {t('云端后台统一配置')}
                    </span>
                  </div>
                  <p className="field-help">
                    {t(
                      '当前已连接 tmate.cloud 云服务，已自动使用高德地图模型及云端后台配置的高德 Key，无需在本机手动填写。',
                    )}
                  </p>
                </>
              ) : (
                <>
                  <div className="settings-label map-select-row">
                    <span>{t('行程底图')}</span>
                    <Select
                      value={mapProvider}
                      onValueChange={(v) => {
                        if (!v) return;
                        setAmapNote('');
                        onMapProvider(v === 'amap' ? 'amap' : 'osm');
                      }}
                    >
                      <SelectTrigger aria-label={t('行程底图来源')}>
                        <SelectValue>
                          {mapProvider === 'amap'
                            ? t('高德地图')
                            : harmony ? huaweiMapName(language) : t('开源底图')}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent
                        className="map-select-menu"
                        align="end"
                        alignItemWithTrigger={false}
                      >
                        <SelectItem value="osm">
                          {harmony ? huaweiMapName(language) : t('开源底图（免 Key）')}
                        </SelectItem>
                        <SelectItem value="amap">
                          {t('高德地图（中文）')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {!harmony && mapProvider === 'osm' && (
                    <div className="settings-label map-select-row">
                      <span>{t('底图风格')}</span>
                      <Select
                        value={osmStyle}
                        onValueChange={(v) =>
                          v && onOsmStyle(v === 'osm' ? 'osm' : 'voyager')
                        }
                      >
                        <SelectTrigger aria-label={t('开源底图风格')}>
                          <SelectValue>
                            {osmStyle === 'osm'
                              ? t('OSM 标准')
                              : t('CARTO 浅色')}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent
                          className="map-select-menu"
                          align="end"
                          alignItemWithTrigger={false}
                        >
                          <SelectItem value="voyager">
                            {t('CARTO 浅色（高清）')}
                          </SelectItem>
                          <SelectItem value="osm">{t('OSM 标准')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <form
                    className="connect-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveAmap(amapDraft ?? amapKey);
                    }}
                  >
                    <label htmlFor="amap-web-key">
                      <MapPin size={14} className="inline-icon" />{' '}
                      {t('高德 Web 服务 Key（选填）')}{' '}
                    </label>
                    <Input
                      id="amap-web-key"
                      type="password"
                      placeholder={
                        isValidAmapKey(amapKey)
                          ? t('已配置 32 位 Key（留空保存可清除）')
                          : t('填写 32 位高德 Web 服务 Key')
                      }
                      value={amapDraft ?? amapKey}
                      onChange={(e) => {
                        setAmapDraft(e.target.value);
                        setAmapNote('');
                        setAmapError('');
                      }}
                      autoComplete="off"
                    />
                    <p className="field-help">
                      {t('仅存本机 · 需高德「Web 服务」类型 Key')}
                    </p>
                    <div className="form-actions">
                      <Button type="submit">{t('保存 Key')}</Button>
                      {isValidAmapKey(amapKey) && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => saveAmap('')}
                        >
                          {' '}
                          {t('清除')}{' '}
                        </Button>
                      )}
                    </div>
                    {amapError && (
                      <p role="alert" className="error-message">
                        {t(amapError)}
                      </p>
                    )}
                    {amapNote && (
                      <output className="field-help">{t(amapNote)}</output>
                    )}
                  </form>
                </>
              )}
            </section>
          </div>
        )}

        {settingsTab === 'display' && (
          <div
            id="settings-panel-display"
            role="tabpanel"
            aria-labelledby="settings-tab-display"
            className="settings-tab-panel"
          >
            <section className="panel settings-panel">
              <div className="settings-label">
                <span>{t('费用货币')}</span>
                <Select
                  value={currency}
                  onValueChange={(v) => v && onCurrency(v)}
                >
                  <SelectTrigger aria-label={t('费用货币')}>
                    <SelectValue>{currency}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {!currencyPresets.includes(currency) && (
                      <SelectItem value={currency}>{currency}</SelectItem>
                    )}
                    {currencyPresets.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="settings-label">
                <span>{t('单位与时区')}</span>
                <span className="settings-inline-value">
                  {t('km · kWh · °C · 北京时间')}
                </span>
              </div>

              <form className="connect-form" onSubmit={savePrice}>
                <label htmlFor="electricity-price">
                  {t('电费单价（{0} / kWh）', currency)}
                </label>
                <Input
                  id="electricity-price"
                  inputMode="decimal"
                  type="text"
                  placeholder={t('如 0.56，留空关闭补算')}
                  value={priceDraft ?? displayedPrice}
                  onChange={(event) => {
                    setPriceDraft(event.target.value);
                    setSavedPrice(undefined);
                    setPriceError('');
                  }}
                />
                <p className="field-help">
                  {t('仅补算未记录费用的充电，不修改原数据')}
                </p>
                <Button type="submit">{t('保存单价')}</Button>
                {priceError && (
                  <p role="alert" className="error-message">
                    {t(priceError)}
                  </p>
                )}
                {savedPrice !== undefined && (
                  <output className="field-help">
                    {savedPrice === null
                      ? t('已关闭费用估算')
                      : t(
                          '已保存：{0} / kWh',
                          formatCurrency(savedPrice, currency, formatLocale, {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 4,
                          }),
                        )}
                  </output>
                )}
              </form>
            </section>
          </div>
        )}

        {settingsTab === 'version' && (
          <div
            id="settings-panel-version"
            role="tabpanel"
            aria-labelledby="settings-tab-version"
            className="settings-tab-panel"
          >
            <section className="panel settings-panel">
              <div className="update-status-row">
                <div>
                  <strong>TMate v{appInfo?.version ?? APP_VERSION}</strong>
                  <p className="field-help" style={{ margin: '2px 0 0' }}>
                    {t('构建 {0}', appInfo?.buildNumber ?? APP_BUILD_NUMBER)} ·{' '}
                    {appInfo?.platform === 'android'
                      ? 'Android'
                      : appInfo?.platform === 'ios'
                        ? 'iOS'
                        : harmony
                          ? 'HarmonyOS'
                          : t('网页预览')}
                  </p>
                </div>
                {allowUpdateCheck && onCheckUpdate && (
                  <span
                    className={`update-status-pill ${
                      updateResult?.hasUpdate ? 'has-update' : ''
                    }`}
                  >
                    {updateChecking
                      ? t('检查中…')
                      : updateResult?.hasUpdate && updateResult.latest
                        ? t('新版本 v{0}', updateResult.latest.version)
                        : updateResult
                          ? t('已是最新')
                          : t('未检查')}
                  </span>
                )}
              </div>

              {allowUpdateCheck && onCheckUpdate && (
                <>
                  <div className="form-actions" style={{ marginTop: 10 }}>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updateChecking}
                      onClick={() => onCheckUpdate()}
                    >
                      <RefreshCw
                        size={14}
                        className={updateChecking ? 'spin' : undefined}
                      />{' '}
                      {updateChecking ? t('检查中…') : t('检查更新')}
                    </Button>
                    {updateResult?.hasUpdate && updateResult.latest && (
                      <Button
                        type="button"
                        onClick={() => onOpenUpdateDialog?.()}
                      >
                        <Download size={14} /> {t('升级 v')}
                        {updateResult.latest.version}
                      </Button>
                    )}
                  </div>

                  {updateError && (
                    <p
                      role="alert"
                      className="error-message"
                      style={{ marginTop: 8 }}
                    >
                      {translateDisplayError(updateError, language, t)}
                    </p>
                  )}

                  {onAutoCheckUpdate && (
                    <div className="settings-label">
                      <span>{t('启动自动检查')}</span>
                      <Select
                        value={autoCheckUpdate ? 'on' : 'off'}
                        onValueChange={(v) =>
                          v && onAutoCheckUpdate(v === 'on')
                        }
                      >
                        <SelectTrigger aria-label={t('启动自动检查更新')}>
                          <SelectValue>
                            {autoCheckUpdate ? t('开启') : t('关闭')}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="on">{t('开启')}</SelectItem>
                          <SelectItem value="off">{t('关闭')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {onCustomUpdateServer && (
                    <details className="advanced-fields">
                      <summary>{t('自定义更新源（可选）')}</summary>
                      <form
                        className="connect-form"
                        style={{ marginTop: 8, marginBottom: 4 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const raw = (
                            updateServerDraft ?? customUpdateServer
                          ).trim();
                          try {
                            const normalized = raw
                              ? normalizeUpdateServerBase(raw)
                              : '';
                            onCustomUpdateServer(normalized);
                            setUpdateServerDraft(normalized);
                            setUpdateServerErr('');
                            setUpdateServerMsg(
                              normalized ? '已保存更新源' : '已恢复默认更新源',
                            );
                            onCheckUpdate(normalized);
                          } catch (err) {
                            setUpdateServerErr(
                              err instanceof Error
                                ? err.message
                                : '地址格式无效',
                            );
                            setUpdateServerMsg('');
                          }
                        }}
                      >
                        <Input
                          id="update-server-url"
                          type="url"
                          placeholder={t('默认：{0}', effectiveUpdateServer)}
                          value={updateServerDraft ?? customUpdateServer}
                          onChange={(e) => {
                            setUpdateServerDraft(e.target.value);
                            setUpdateServerErr('');
                            setUpdateServerMsg('');
                          }}
                        />
                        <Button type="submit" variant="outline">
                          {' '}
                          {t('保存并检查')}{' '}
                        </Button>
                        {updateServerErr && (
                          <p role="alert" className="error-message">
                            {t(updateServerErr)}
                          </p>
                        )}
                        {updateServerMsg && (
                          <output className="field-help">
                            {t(updateServerMsg)}
                          </output>
                        )}
                      </form>
                    </details>
                  )}
                </>
              )}

              <div className="settings-legal-links">
                <button
                  type="button"
                  className="settings-legal-button"
                  onClick={() => {
                    if (hasNativePrivacy()) void showNativePolicy(language);
                    else setPrivacyOpen(true);
                  }}
                >
                  <FileText size={14} />
                  <span>{t('隐私政策与数据说明')}</span>
                </button>
                {!harmony && (
                  <a
                    href="https://github.com/teslamate-org/teslamate"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {' '}
                    {t('TeslaMate 开源项目 ↗')}{' '}
                  </a>
                )}
              </div>

              <p className="settings-disclaimer">
                {' '}
                {t(
                  'TMate 是基于开源项目 TeslaMate 开发的独立第三方只读数据工具，与 Tesla, Inc. 无任何官方关联、授权或背书。',
                )}{' '}
                {t(
                  '本应用不提供远程控车，也不采集车辆官方账号密码或访问令牌。',
                )}
              </p>
            </section>
          </div>
        )}
      </div>
      {!hasNativePrivacy() && (
        <PrivacyPolicyDialog
          open={privacyOpen}
          onClose={() => setPrivacyOpen(false)}
        />
      )}
    </div>
  );
}
