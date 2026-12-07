# TMate

<img src="public/icon.svg" alt="TMate Logo" width="88" height="88" />

你的 Tesla 数据，随手可看。一个主打手机 App（Android / iOS，兼顾网页）的**开源只读客户端**：

- **已有 TeslaMate / Grafana（零部署直连，永久免费）**：打开 App 直接填入你的 Grafana 地址与凭据即可读取车辆数据，**无需额外部署 TMate 后端**。
- **不想自建服务器（可选接入官方托管云）**：可直接接入官方多租户云托管服务 **[TMate Cloud](https://tmate.cloud)**（或任何兼容公开 [SaaS 协议](docs/saas-protocol.md) 的服务端），3 分钟免部署上车。
- **兼容原有自建 TMate 后端**：继续完整支持旧版自部署 Node.js 只读服务（直连 PostgreSQL / MQTT）。

## 核心特性

- **Grafana 直连（开源免部署）**：设备端自动探测 Grafana 中的 TeslaMate PostgreSQL 数据源（`/api/frontend/settings`），通过 `/api/ds/query` 批量执行只读 `SELECT` 查询。Android / iOS 原生壳通过 `CapacitorHttp` 直连，绕过 WebView CORS 限制，数据不经任何第三方服务器。
- **紧凑概览与液态玻璃原生体验**：
  - 概览首屏高信息密度布局：一屏呈现近 30 天行程/里程、电量与额定续航、定位/温度/四轮胎压/车机版本、平均能耗、充入电量、充电费用与累计里程。
  - 重构后的行程与充电卡片：支持按时间/最长里程/最高能耗排序、直流快充/交流慢充分组、SOC 进度条与电网充电效率一目了然。
  - 三层液态玻璃（Liquid Glass）底部导航栏：折射高光与零布局位移平滑切换，支持左右轻扫手势。
- **开源底图 + 可选高德 Key**：行程轨迹默认零配置使用开源高清街道底图（CARTO Voyager / OpenStreetMap，WGS-84 原生对齐，支持拖动、缩放与起终点定位）；也可在设置中选填自己的**高德 Web 服务 Key**（仅存本地设备），一键切换高德中文底图（GCJ-02 精准纠偏）并补充中文道路地址。
- **应用版本自动检测与一键更新**：
  - 遵循公开标准接口 `GET /api/public/app-update`（见 [docs/saas-protocol.md](docs/saas-protocol.md)），启动时静默检测更新，也可在「设置 → 应用版本与自动更新」随时手动检查、切换自动检测开关或指定自定义更新源。
  - 区分**可选更新**（可稍后提醒 / 跳过指定版本）与**强制更新**（低于最低兼容版本时弹窗锁定）。
  - **Android 原生自动安装**：内建 `AppUpdater` Capacitor 插件，对 `.apk` 直链自动后台流式下载并展示进度、可选校验 **SHA-256** 完整性、自动引导授权未知来源安装并拉起系统安装器；iOS / 网页端自动跳转商店或发布页。
- **完整 TeslaMate 数据口径**：电量、续航、里程、内外温度、四轮胎压、软件版本历史、7 / 30 / 90 天统计、行程净耗电（额定续航系数 + 原始功率积分回退）、动能回收、电池 SOC / 续航 / 加热曲线与电费单价补算。

> TMate 客户端坚持**只读透明**原则：不提供任何控车功能，不主动唤醒车辆，代码层面严禁读取 TeslaMate 的 `tokens` 表。

## 界面预览

以下为最新版本的实际界面截图，全部使用内置演示数据，不包含真实车辆、行程或账户信息。

### H5 · 手机端（最新紧凑布局与液态玻璃导航）

| 概览 | 行程 |
| --- | --- |
| [<img src="docs/screenshots/h5-overview.jpg" alt="TMate 手机端概览与液态玻璃底栏" width="290" />](docs/screenshots/h5-overview.jpg) | [<img src="docs/screenshots/h5-drives.jpg" alt="TMate 手机端行程列表" width="290" />](docs/screenshots/h5-drives.jpg) |

| 充电 | 电池 |
| --- | --- |
| [<img src="docs/screenshots/h5-charges.jpg" alt="TMate 手机端充电记录与效率分析" width="290" />](docs/screenshots/h5-charges.jpg) | [<img src="docs/screenshots/h5-battery.jpg" alt="TMate 手机端电池续航趋势" width="290" />](docs/screenshots/h5-battery.jpg) |

### PC · 桌面端

![TMate PC 概览：电量、续航和驾驶里程图表](docs/screenshots/pc-overview.jpg)

![TMate PC 电池：电量指标与满电额定续航趋势](docs/screenshots/pc-battery.jpg)

## 三种连接方式

| 场景 | 使用方式 | 说明 |
| --- | --- | --- |
| **已有 TeslaMate + Grafana（推荐）** | App 设置 → **Grafana 直连** | 填入 Grafana 地址（支持 `/grafana` 反代子路径）与账号密码 / Service Account Token，无需部署 TMate 后端 |
| **没有自建环境** | App 设置 → **TMate 云服务** | 登录 [TMate Cloud](https://tmate.cloud) 或任意兼容 [SaaS 协议](docs/saas-protocol.md) 的云服务 |
| **已有自建 TMate 后端** | App / 网页设置 → **自建后端** | 继续兼容原有 PostgreSQL + MQTT 自托管服务与局域网 30 天配对 Cookie |

### 文档导航

- [Android / iOS 打包与 App 配置](docs/mobile.md)
- [多租户云服务（SaaS）与版本更新开放协议](docs/saas-protocol.md)
- [数据口径、接口与限制](docs/data-and-api.md)
- [自建后端部署与 TeslaMate 一键安装](docs/deployment.md)
- [GitHub Actions 自动打包教程](docs/github-actions.md)

## 移动端配置（[mobile.config.json](mobile.config.json)）

```json
{
  "defaultServerUrl": "",
  "androidHttpOrigin": "",
  "saasApiUrl": ""
}
```

- `saasApiUrl`（可选）：发行构建时可预填官方 HTTPS 云服务地址；开源仓库默认留空，**严禁写入任何密钥**。
- `androidHttpOrigin`（可选）：仅用于局域网明文 HTTP 例外（自动生成 Android `network_security_config.xml`）。

## 开发与验证

需要 Node.js 22.13+（建议 22.x LTS）和 npm：

```bash
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
python3 -m unittest discover -s scripts -p '*_test.py'
npm run build:web
```

`build:web` 输出 `www/`，用于 Capacitor 同步到 Android / iOS 工程（`npm run mobile:sync`），Android 一键打包可执行 `npm run android:apk`。

```text
app/、mobile/                       客户端网页与移动端入口
components/                         共享界面、液态玻璃导航、更新弹窗、多模式连接设置、开源/高德地图
lib/                                Grafana 直连引擎、SaaS 客户端、版本检测与自动更新、开源/高德地图、原生 HTTP 传输
server/                             可选保留的旧版自托管只读 PostgreSQL / MQTT 后端
deploy/、scripts/                   配置校验、移动打包、一键安装与部署模板
docs/                               SaaS 与版本更新协议、移动端打包、数据口径与部署文档
android/、ios/                      Capacitor 原生工程（含 Android AppUpdaterPlugin 原生 APK 下载安装插件）
```

## 安全与边界

- **只读与透明**：Grafana 直连模式仅在本地构造参数化 `SELECT` / `WITH` 语句，拒绝分号多语句与 `tokens` 表访问。
- **本机密钥隔离**：用户选填的高德 Web Key 与「记住连接」配置仅保存在当前设备本地，不上传第三方服务器；点击断开或清除立即删除。
- **安装完整性保护**：Android 自动更新支持服务端下发 `SHA-256` 校验值，校验失败立即删除临时包并中止安装。
- **HTTPS 优先**：公网连接强制 HTTPS，原生传输默认禁用跨站重定向以防凭据泄漏。

## 致谢

特别感谢 **[TeslaMate](https://github.com/teslamate-org/teslamate)** 项目与社区维护者，以及 [Capacitor](https://capacitorjs.com/)、[React](https://react.dev/)、[Recharts](https://recharts.org/)、[OpenStreetMap](https://www.openstreetmap.org/)、[CARTO](https://carto.com/) 等开源生态。

TMate 是独立第三方客户端，**不是 Tesla、TeslaMate、Grafana 或高德的官方应用**。
