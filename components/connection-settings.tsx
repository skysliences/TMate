'use client';
import { useState, type CSSProperties, type SubmitEvent } from 'react';
import {
  Cable,
  Cloud,
  Database,
  Download,
  Link,
  MapPin,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SectionTitle } from './data-views';
import {
  api,
  connectionMode,
  normalizeBase,
  normalizeGrafanaBase,
  type Connection,
  type ConnectionMode,
} from '@/lib/api';
import type { CarInfo } from '@/lib/data';
import {
  discoverGrafanaDatasource,
  type GrafanaAuth,
} from '@/lib/grafana';
import { useDevicePreference } from '@/lib/preferences';
import { cookieConnection, deviceSession } from '@/lib/device-session';
import {
  DEFAULT_SERVER_URL,
  SAAS_API_URL,
  isAndroidApp,
  isNativeApp,
} from '@/lib/native-transport';
import { parseElectricityPrice } from '@/lib/electricity';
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
  pairingEnabled = false,
  appInfo,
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
  onMapProvider: (v: MapProvider) => void;
  osmStyle: OsmStyle;
  onOsmStyle: (v: OsmStyle) => void;
  amapKey: string;
  onAmapKey: (v: string) => boolean;
  localService?: boolean;
  pairingEnabled?: boolean;
  appInfo?: InstalledAppInfo;
  autoCheckUpdate?: boolean;
  onAutoCheckUpdate?: (enabled: boolean) => void;
  customUpdateServer?: string;
  effectiveUpdateServer?: string;
  onCustomUpdateServer?: (url: string) => boolean;
  updateResult?: AppUpdateCheckResult | null;
  updateChecking?: boolean;
  updateError?: string;
  onCheckUpdate?: (serverOverride?: string) => void;
  onOpenUpdateDialog?: () => void;
}) {
  const [settingsTab, setSettingsTab] = useState<
    'source' | 'map' | 'display' | 'version'
  >('source');
  const [updateServerDraft, setUpdateServerDraft] = useState<string | null>(null);
  const [updateServerMsg, setUpdateServerMsg] = useState('');
  const [updateServerErr, setUpdateServerErr] = useState('');
  const nativeApp = isNativeApp();
  const androidApp = isAndroidApp();
  const currentMode = connectionMode(connection);

  // Default to Grafana direct mode for mobile / standalone clients; keep self-hosted
  // server mode selected first only when opened directly on a local TMate NAS web page.
  const defaultTab: ConnectionMode =
    currentMode ??
    (localService && !nativeApp ? 'server' : 'grafana');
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
  const [rememberGrafana, setRememberGrafana] = useState(nativeApp);

  // Multi-tenant SaaS form state
  const [savedSaasUrl, saveSaasUrl] = useDevicePreference(
    'tmate-saas-url',
    SAAS_API_URL,
  );
  const [saasUrlDraft, setSaasUrlDraft] = useState<string | null>(null);
  const saasUrl =
    saasUrlDraft ??
    (currentMode === 'saas' ? connection?.base : undefined) ??
    savedSaasUrl ??
    SAAS_API_URL;
  const [saasAuthMode, setSaasAuthMode] = useState<'password' | 'token'>(
    'password',
  );
  const [saasAccount, setSaasAccount] = useState(
    connection?.account?.email ?? '',
  );
  const [saasPassword, setSaasPassword] = useState('');
  const [saasToken, setSaasToken] = useState('');
  const [rememberSaas, setRememberSaas] = useState(nativeApp);

  // Legacy self-hosted TMate server form state
  const [savedBase, saveBase] = useDevicePreference('voltlog-service', '');
  const [baseDraft, setBase] = useState<string | null>(null);
  const base =
    baseDraft ??
    (currentMode === 'server' ? connection?.base : undefined) ??
    (androidApp
      ? savedBase || DEFAULT_SERVER_URL
      : localService && typeof window !== 'undefined'
        ? window.location.origin
        : savedBase || DEFAULT_SERVER_URL);
  const [key, setKey] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Electricity price state
  const [priceDraft, setPriceDraft] = useState<string | null>(null);
  const [priceNote, setPriceNote] = useState('');
  const [priceError, setPriceError] = useState('');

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
    setPriceNote('');
    setPriceError('');
    try {
      const value = parseElectricityPrice(priceDraft ?? electricityPrice);
      if (!onElectricityPrice(value == null ? '' : String(value)))
        throw new Error('当前设备禁止保存本地设置，请允许站点存储后重试');
      setPriceDraft(null);
      setPriceNote(
        value == null ? '已关闭费用估算' : `已保存：${currency} ${value} / kWh`,
      );
    } catch (err) {
      setPriceError(err instanceof Error ? err.message : '单价格式无效');
    }
  }

  function saveAmap(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setAmapNote('');
    setAmapError('');
    try {
      const normalized = normalizeAmapKey(amapDraft ?? amapKey);
      if (!onAmapKey(normalized))
        throw new Error('当前设备禁止保存本地设置，请允许站点存储后重试');
      setAmapDraft(null);
      if (normalized) {
        onMapProvider('amap');
        setAmapNote('已保存高德 Web Key 并切换为高德地图（仅保存于当前设备）');
      } else {
        if (mapProvider === 'amap' && currentMode === 'grafana')
          onMapProvider('osm');
        setAmapNote('已清除本地高德 Key，地图使用开源底图');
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
      setError(err instanceof Error ? err.message : 'Grafana 连接失败');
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
      const normalizedBase = normalizeBase(saasUrl);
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
      if (rememberSaas) saveConnectionToDevice(nextConnection);
      else clearSavedConnection();
      setSaasPassword('');
      setSaasToken('');
      onConnect(nextConnection, result.cars);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TMate 云服务连接失败');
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
      setError(err instanceof Error ? err.message : '连接失败');
    } finally {
      setBusy(false);
    }
  }

  const connectionTitle = !connection
    ? localService
      ? '选择数据源连接车辆'
      : '当前为演示模式'
    : currentMode === 'grafana'
      ? 'Grafana 已直连'
      : currentMode === 'saas'
        ? 'TMate 云服务已登录'
        : '数据服务已连接';

  const connectionSubtitle = !connection
    ? '输入你的 Grafana 即可免费直连查看；没有自建环境也可登录 TMate 云服务。'
    : currentMode === 'grafana'
      ? `${connection.base}${connection.grafana?.datasource?.name ? ` · 数据源 ${connection.grafana.datasource.name}` : ''}`
      : currentMode === 'saas'
        ? `${connection.account?.email || connection.base}${connection.account?.plan ? ` · ${connection.account.plan}` : ''}`
        : connection.base;

  const settingsTabs = [
    { id: 'source', label: '数据源', icon: Cable },
    { id: 'map', label: '地图', icon: MapPin },
    { id: 'display', label: '显示', icon: SlidersHorizontal },
    {
      id: 'version',
      label: '版本',
      icon: Smartphone,
      badge: Boolean(updateResult?.hasUpdate),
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
        aria-label="设置分类"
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
                <span className="settings-tab-dot" aria-label="有可用更新" />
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
              <SectionTitle title="连接数据源" />
        <div className="connection-heading">
          <span className="record-icon">
            {currentMode === 'saas' ? (
              <Cloud size={20} />
            ) : currentMode === 'grafana' ? (
              <Database size={20} />
            ) : (
              <Cable size={20} />
            )}
          </span>
          <div>
            <strong>{connectionTitle}</strong>
            <p className="subtle">{connectionSubtitle}</p>
          </div>
        </div>

        <div
          className="mode-switcher"
          role="tablist"
          aria-label="选择数据源连接方式"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'grafana'}
            className={mode === 'grafana' ? 'is-active' : ''}
            onClick={() => switchMode('grafana')}
          >
            <Database size={15} />
            Grafana 直连
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'saas'}
            className={mode === 'saas' ? 'is-active' : ''}
            onClick={() => switchMode('saas')}
          >
            <Cloud size={15} />
            TMate 云服务
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'server'}
            className={mode === 'server' ? 'is-active' : ''}
            onClick={() => switchMode('server')}
          >
            <Server size={15} />
            自建后端
          </button>
        </div>

        {mode === 'grafana' && (
          <form className="connect-form" onSubmit={connectGrafana}>
            <label htmlFor="grafana-url">Grafana 地址</label>
            <Input
              id="grafana-url"
              type="url"
              required
              placeholder="https://grafana.example.com"
              value={grafanaUrl}
              onChange={(e) => setGrafanaUrlDraft(e.target.value)}
              autoComplete="url"
            />
            <p className="field-help">
              直接填写你现有的 TeslaMate Grafana 地址（支持反代子路径，如
              /grafana），无需额外部署 TMate 后端。
              {!nativeApp &&
                ' 浏览器直连受 CORS 跨域限制，推荐使用 iOS / Android App 直连。'}
            </p>
            {grafanaUrl.startsWith('http://') && (
              <p className="field-help">
                当前连接未加密，仅建议在可信局域网使用；外网请使用 HTTPS。
              </p>
            )}

            <fieldset className="auth-fieldset">
              <legend>认证方式</legend>
              <div className="auth-pills">
                {(
                  [
                    ['basic', '账号密码'],
                    ['token', 'API Token'],
                    ['none', '免认证'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={grafanaAuthType === value}
                    className={grafanaAuthType === value ? 'is-active' : ''}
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
                <label htmlFor="grafana-user">Grafana 用户名</label>
                <Input
                  id="grafana-user"
                  type="text"
                  required
                  value={grafanaUser}
                  onChange={(e) => setGrafanaUser(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                />
                <label htmlFor="grafana-pass">Grafana 密码</label>
                <Input
                  id="grafana-pass"
                  type="password"
                  required
                  value={grafanaPass}
                  onChange={(e) => setGrafanaPass(e.target.value)}
                  placeholder="输入 Grafana 登录密码"
                  autoComplete="current-password"
                />
              </>
            )}

            {grafanaAuthType === 'token' && (
              <>
                <label htmlFor="grafana-token">Service Account Token</label>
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
                  推荐在 Grafana 的 Administration → Service accounts 创建
                  Viewer 角色的只读 Token，无需暴露管理员密码。
                </p>
              </>
            )}

            {grafanaAuthType === 'none' && (
              <p className="field-help">
                适用于已开启匿名访问（GF_AUTH_ANONYMOUS_ENABLED=true）的内网
                Grafana。
              </p>
            )}

            <details className="advanced-fields">
              <summary>高级选项（数据源 UID，可选）</summary>
              <label htmlFor="grafana-ds-uid">PostgreSQL 数据源 UID</label>
              <Input
                id="grafana-ds-uid"
                type="text"
                value={grafanaDsUid}
                onChange={(e) => setGrafanaDsUid(e.target.value)}
                placeholder="留空则自动探测 TeslaMate 数据源"
                autoComplete="off"
              />
            </details>

            <label className="remember-toggle">
              <input
                type="checkbox"
                checked={rememberGrafana}
                onChange={(e) => setRememberGrafana(e.target.checked)}
              />
              <span>在此设备记住连接，下次打开 App 自动接入</span>
            </label>

            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="form-actions">
              <Button type="submit" disabled={busy}>
                <Link size={16} />
                {busy
                  ? '正在探测数据源…'
                  : currentMode === 'grafana'
                    ? '更新 Grafana 连接'
                    : '连接我的 Grafana'}
              </Button>
              {connection && (
                <Button type="button" variant="outline" onClick={onDisconnect}>
                  {localService ? '断开连接' : '断开并返回演示'}
                </Button>
              )}
            </div>
          </form>
        )}

        {mode === 'saas' && (
          <form className="connect-form" onSubmit={connectSaas}>
            <p className="field-help">
              还没有自建 TeslaMate 或 Grafana？接入 TMate
              多租户云服务，由云端自动托管车辆数据采集与实时状态，登录即可使用。
            </p>
            <label htmlFor="saas-url">TMate 云服务地址</label>
            <Input
              id="saas-url"
              type="url"
              required
              placeholder="https://cloud.tmate.example.com"
              value={saasUrl}
              onChange={(e) => setSaasUrlDraft(e.target.value)}
              autoComplete="url"
            />
            {!SAAS_API_URL && (
              <p className="field-help">
                开源构建默认不内置私有云地址；请填写你订阅的 TMate
                托管云服务地址（协议规范见仓库 docs/saas-protocol.md）。
              </p>
            )}

            <fieldset className="auth-fieldset">
              <legend>登录方式</legend>
              <div className="auth-pills">
                <button
                  type="button"
                  aria-pressed={saasAuthMode === 'password'}
                  className={saasAuthMode === 'password' ? 'is-active' : ''}
                  onClick={() => {
                    setSaasAuthMode('password');
                    setError('');
                  }}
                >
                  账号登录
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
                  访问令牌
                </button>
              </div>
            </fieldset>

            {saasAuthMode === 'password' ? (
              <>
                <label htmlFor="saas-account">云服务账号</label>
                <Input
                  id="saas-account"
                  type="text"
                  required
                  value={saasAccount}
                  onChange={(e) => setSaasAccount(e.target.value)}
                  placeholder="邮箱或手机号"
                  autoComplete="username"
                />
                <label htmlFor="saas-password">登录密码</label>
                <Input
                  id="saas-password"
                  type="password"
                  required
                  value={saasPassword}
                  onChange={(e) => setSaasPassword(e.target.value)}
                  placeholder="输入云服务账号密码"
                  autoComplete="current-password"
                />
              </>
            ) : (
              <>
                <label htmlFor="saas-token">访问令牌（Access Token）</label>
                <Input
                  id="saas-token"
                  type="password"
                  required
                  value={saasToken}
                  onChange={(e) => setSaasToken(e.target.value)}
                  placeholder="粘贴云服务控制台生成的令牌"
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
              <span>在此设备保持登录状态</span>
            </label>

            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="form-actions">
              <Button type="submit" disabled={busy}>
                <Cloud size={16} />
                {busy
                  ? '正在登录云服务…'
                  : currentMode === 'saas'
                    ? '重新登录云服务'
                    : '登录 TMate 云服务'}
              </Button>
              {connection && (
                <Button type="button" variant="outline" onClick={onDisconnect}>
                  退出云服务
                </Button>
              )}
            </div>
          </form>
        )}

        {mode === 'server' &&
          (connection?.auth === 'cookie' ? (
            <div className="device-connected">
              <p className="field-help">
                这台设备已配对。30
                天内再次打开网页将自动连接，无需重复输入密钥。
              </p>
              <Button type="button" variant="outline" onClick={onDisconnect}>
                退出此设备
              </Button>
            </div>
          ) : (
            <form className="connect-form" onSubmit={connectServer}>
              <label htmlFor="service-url">自建 TMate 服务地址</label>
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
              <p className="field-help">
                适用于已独立部署 TMate Node.js 后端（直连 PostgreSQL /
                MQTT）的老用户。如果你只有 Grafana，请切换到上方「Grafana
                直连」。
              </p>
              {(!androidApp || DEFAULT_SERVER_URL) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setBase(
                      androidApp ? DEFAULT_SERVER_URL : window.location.origin,
                    )
                  }
                >
                  {androidApp ? '使用配置中的地址' : '使用当前网页地址'}
                </Button>
              )}
              {base.startsWith('http://') && (
                <p className="field-help">
                  当前连接未加密，仅在可信家庭局域网使用。安卓需要在打包配置中明确允许此地址；外网请使用
                  HTTPS。
                </p>
              )}
              <label htmlFor="service-key">访问密钥</label>
              <Input
                id="service-key"
                type="password"
                required
                minLength={32}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="数据服务中设置的 API_KEY"
                autoComplete="off"
              />
              <p className="field-help">
                {pairingEnabled
                  ? '填写服务器 .env 中的 API_KEY，或向管理员获取配对链接。连接后记住此设备 30 天。'
                  : '填写服务器 .env 中的 API_KEY，不是 Tesla 密码或高德 Key。'}
              </p>
              {error && (
                <p role="alert" className="error-message">
                  {error}
                </p>
              )}
              <div className="form-actions">
                <Button type="submit" disabled={busy}>
                  <Link size={16} />
                  {busy
                    ? '正在验证连接…'
                    : currentMode === 'server'
                      ? '更新连接'
                      : '连接自建服务'}
                </Button>
                {connection && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onDisconnect}
                  >
                    {localService ? '断开连接' : '断开并返回演示'}
                  </Button>
                )}
              </div>
            </form>
          ))}

        <p className="note">
          <ShieldCheck size={16} />
          {mode === 'grafana'
            ? '开源客户端直连你的 Grafana，仅执行只读 SELECT 查询，绝不读取 Tesla 令牌表，数据不经过第三方服务器。'
            : mode === 'saas'
              ? '云服务仅用于未自建 TeslaMate 的车主，客户端与云服务通过标准只读接口通信。'
              : '这里只读取车辆数据，不需要你的 Tesla 账号密码。数据库连接信息只保存在你自己的服务器。'}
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
            <section className="panel">
              <SectionTitle title="地图与高德 Key" />
          <div className="settings-label">
            <span>行程底图</span>
            <Select
              value={mapProvider}
              onValueChange={(v) =>
                v && onMapProvider(v === 'amap' ? 'amap' : 'osm')
              }
            >
              <SelectTrigger aria-label="行程底图来源">
                <SelectValue>
                  {mapProvider === 'amap' ? '高德地图' : '开源底图'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="osm">开源底图（默认 · 免 Key）</SelectItem>
                <SelectItem value="amap">高德地图（中文道路）</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {mapProvider === 'osm' ? (
            <div className="settings-label">
              <span>开源底图风格</span>
              <Select
                value={osmStyle}
                onValueChange={(v) =>
                  v && onOsmStyle(v === 'osm' ? 'osm' : 'voyager')
                }
              >
                <SelectTrigger aria-label="开源底图风格">
                  <SelectValue>
                    {osmStyle === 'osm'
                      ? 'OpenStreetMap 标准'
                      : 'CARTO 浅色街道'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="voyager">CARTO 浅色街道（高清）</SelectItem>
                  <SelectItem value="osm">OpenStreetMap 标准</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="field-help">
              {isValidAmapKey(amapKey)
                ? '已使用你本机填写的高德 Web Key（GCJ-02 精准纠偏）。'
                : currentMode && currentMode !== 'grafana'
                  ? '当前未填本地 Key，将优先尝试使用服务端托管的高德地图，不可用时自动回退开源底图。'
                  : 'Grafana 直连模式使用高德地图需要填写下方的高德 Web Key，未填写时将自动使用开源底图。'}
            </p>
          )}
          <form className="connect-form" onSubmit={saveAmap}>
            <label htmlFor="amap-web-key">
              <MapPin size={14} className="inline-icon" /> 高德 Web 服务 Key（选填）
            </label>
            <Input
              id="amap-web-key"
              type="password"
              placeholder={
                isValidAmapKey(amapKey)
                  ? '已配置 32 位 Key（留空保存可清除）'
                  : '填写高德「Web 服务」32 位 Key'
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
              需使用高德开放平台「Web 服务」类型 Key（非 JS SDK）。Key
              仅保存在当前设备本地，用于渲染高德中文底图及在行程详情补充中文道路地址。
            </p>
            <div className="form-actions">
              <Button type="submit">保存高德 Key</Button>
              {isValidAmapKey(amapKey) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onAmapKey('');
                    setAmapDraft('');
                    if (currentMode === 'grafana') onMapProvider('osm');
                    setAmapError('');
                    setAmapNote('已清除本机高德 Key，已切换回开源底图');
                  }}
                >
                  清除 Key
                </Button>
              )}
            </div>
            {amapError && (
              <p role="alert" className="error-message">
                {amapError}
              </p>
            )}
            {amapNote && <output className="field-help">{amapNote}</output>}
          </form>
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
            <section className="panel">
              <SectionTitle title="显示偏好" />
          <div className="settings-label">
            费用货币
            <Select value={currency} onValueChange={(v) => v && onCurrency(v)}>
              <SelectTrigger aria-label="费用货币">
                <SelectValue>{currency}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {['¥', '$', '€', '£'].map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="field-help">
            仅更换符号，不进行汇率换算。请与 TeslaMate 费用记录一致。
          </p>
          <p className="note settings-note">
            距离 km · 电量 kWh · 温度 °C
            <br />
            日期按中国标准时间显示
          </p>
          <form className="connect-form" onSubmit={savePrice}>
            <label htmlFor="electricity-price">
              电费单价（{currency} / kWh）
            </label>
            <Input
              id="electricity-price"
              inputMode="decimal"
              type="text"
              placeholder="例如 0.56，留空关闭估算"
              value={priceDraft ?? electricityPrice}
              onChange={(event) => {
                setPriceDraft(event.target.value);
                setPriceNote('');
                setPriceError('');
              }}
            />
            <p className="field-help">
              只补算费用未记录的充电，优先按电网用电量计算，缺失时按充入电量估算。不覆盖已有费用，不修改
              TeslaMate。单价仅保存在当前设备，修改后会重新估算历史记录。
            </p>
            <Button type="submit">保存电费单价</Button>
            {priceError && (
              <p role="alert" className="error-message">
                {priceError}
              </p>
            )}
            {priceNote && <output className="field-help">{priceNote}</output>}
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
            <section className="panel">
              <SectionTitle title="应用版本与自动更新" />
          <div className="update-status-row">
            <div>
              <strong>
                TMate v{appInfo?.version ?? APP_VERSION}
              </strong>
              <p className="field-help" style={{ margin: '2px 0 0' }}>
                Build {appInfo?.buildNumber ?? APP_BUILD_NUMBER} ·{' '}
                {appInfo?.platform === 'android'
                  ? 'Android 原生'
                  : appInfo?.platform === 'ios'
                    ? 'iOS 原生'
                    : '网页预览'}
              </p>
            </div>
            <span
              className={`update-status-pill ${
                updateResult?.hasUpdate ? 'has-update' : ''
              }`}
            >
              {updateChecking
                ? '检查中…'
                : updateResult?.hasUpdate && updateResult.latest
                  ? `新版本 v${updateResult.latest.version}`
                  : updateResult
                    ? '已是最新'
                    : '未检查'}
            </span>
          </div>

          <div className="form-actions" style={{ marginBottom: 14 }}>
            <Button
              type="button"
              variant="outline"
              disabled={updateChecking}
              onClick={() => onCheckUpdate?.()}
            >
              <RefreshCw
                size={14}
                className={updateChecking ? 'spin' : undefined}
              />{' '}
              {updateChecking ? '正在检查…' : '检查更新'}
            </Button>
            {updateResult?.hasUpdate && updateResult.latest && (
              <Button type="button" onClick={() => onOpenUpdateDialog?.()}>
                <Download size={14} /> 升级至 v{updateResult.latest.version}
              </Button>
            )}
          </div>

          {updateError && (
            <p role="alert" className="error-message" style={{ marginBottom: 10 }}>
              {updateError}
            </p>
          )}
          {updateResult && !updateResult.hasUpdate && !updateError && (
            <output className="field-help" style={{ display: 'block', marginBottom: 10 }}>
              当前已是最新版本（检测源：{updateResult.serverBaseUrl}）。
            </output>
          )}

          {onAutoCheckUpdate && (
            <div className="settings-label">
              <span>启动自动检查更新</span>
              <Select
                value={autoCheckUpdate ? 'on' : 'off'}
                onValueChange={(v) => v && onAutoCheckUpdate(v === 'on')}
              >
                <SelectTrigger aria-label="启动自动检查更新">
                  <SelectValue>
                    {autoCheckUpdate ? '开启（推荐）' : '关闭'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on">开启（推荐）</SelectItem>
                  <SelectItem value="off">关闭（仅手动检查）</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {onCustomUpdateServer && (
            <form
              className="connect-form"
              onSubmit={(e) => {
                e.preventDefault();
                const raw = (updateServerDraft ?? customUpdateServer).trim();
                try {
                  const normalized = raw ? normalizeUpdateServerBase(raw) : '';
                  onCustomUpdateServer(normalized);
                  setUpdateServerDraft(normalized);
                  setUpdateServerErr('');
                  setUpdateServerMsg(
                    normalized
                      ? `已保存自定义更新源：${normalized}`
                      : `已恢复默认更新源（${effectiveUpdateServer}）`,
                  );
                  onCheckUpdate?.(normalized);
                } catch (err) {
                  setUpdateServerErr(
                    err instanceof Error ? err.message : '更新源地址格式无效',
                  );
                  setUpdateServerMsg('');
                }
              }}
            >
              <label htmlFor="update-server-url">版本更新服务地址（选填）</label>
              <Input
                id="update-server-url"
                type="url"
                placeholder={`留空默认：${effectiveUpdateServer}`}
                value={updateServerDraft ?? customUpdateServer}
                onChange={(e) => {
                  setUpdateServerDraft(e.target.value);
                  setUpdateServerErr('');
                  setUpdateServerMsg('');
                }}
              />
              <p className="field-help">
                默认使用当前连接的 SaaS 管理后台或官方地址（{DEFAULT_UPDATE_SERVER}
                ）拉取版本与更新说明；Android 安装包支持直接下载校验并唤起安装。
              </p>
              <Button type="submit" variant="outline">
                保存并检查更新
              </Button>
              {updateServerErr && (
                <p role="alert" className="error-message">
                  {updateServerErr}
                </p>
              )}
              {updateServerMsg && (
                <output className="field-help">{updateServerMsg}</output>
              )}
            </form>
          )}
        </section>

            <section className="panel app-info settings-secondary-panel">
              <Smartphone size={23} />
              <h2>开源客户端 · 双模式随身看车</h2>
              <p>
                客户端完全开源，主打 Android / iOS App 体验：已有 TeslaMate
                的用户输入 Grafana 地址即可免费直连；没有自建环境的用户可选择接入
                TMate 托管云服务。
              </p>
              <a
                href="https://github.com/teslamate-org/teslamate"
                target="_blank"
                rel="noreferrer"
              >
                查看 TeslaMate 项目 ↗
              </a>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
