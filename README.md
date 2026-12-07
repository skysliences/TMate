# TMate

<img src="public/icon.svg" alt="TMate Logo" width="88" height="88" />

你的 Tesla 数据，随手可看。一个主打手机 App（Android / iOS，兼顾网页）的**开源只读客户端**：

- **已有 TeslaMate / Grafana（零部署直连）**：打开 App 直接输入你的 Grafana 地址和凭据，即可读取车辆数据，**无需额外部署 TMate 后端**。
- **没有自建环境（可选接入云服务）**：通过公开标准协议接入独立闭源的 TMate 多租户托管云服务，开箱即用。
- **兼容原有自建 TMate 后端**：继续完整支持旧版自部署 Node.js 只读服务（直连 PostgreSQL / MQTT）。

## 核心特性

- **Grafana 直连（开源免部署）**：客户端在设备端自动探测 Grafana 中的 TeslaMate PostgreSQL 数据源（`/api/frontend/settings`），通过 `/api/ds/query` 批量执行只读 `SELECT` 查询。Android / iOS 原生壳通过 `CapacitorHttp` 直连，彻底绕过浏览器 CORS 限制，数据不经任何第三方服务器。
- **开源底图 + 可选高德 Key**：行程地图默认零配置使用开源高清街道底图（CARTO Voyager / OpenStreetMap，WGS-84 原生精准对齐，支持拖动平移、缩放与起终点定位）；用户也可在设置中选填自己的**高德 Web 服务 Key**（仅存本地设备），一键切换高德中文底图（GCJ-02 精准纠偏）并在行程详情补充中文道路地址。
- **完整 TeslaMate 数据口径**：电量、续航、里程、温度、车辆位置、四轮胎压、软件版本历史，以及 7 / 30 / 90 天统计、近 30 天行程汇总、行程净耗电（额定续航系数 + 原始功率积分回退）、动能回收、电池 SOC / 续航 / 加热曲线与电费单价补算。
- **多租户 SaaS 开放协议**：预留干净的「TMate 云服务」登录与令牌接入入口（规范见 [docs/saas-protocol.md](docs/saas-protocol.md)），客户端开源透明，闭源多租户采集服务可独立部署演进。
- **原生体验**：玻璃质感 UI、固定底部导航、触摸滑动切换、支持设备本地记住连接配置。

TMate 客户端不提供车辆控制，不主动唤醒车辆，在代码层面严禁访问 TeslaMate 的 `tokens` 表。

## 界面预览

以下为 TMate 的实际界面截图，全部使用内置演示数据，不包含真实车辆、行程或账户信息。

### PC · 桌面端

![TMate PC 概览：电量、续航和驾驶里程图表](docs/screenshots/pc-overview.jpg)

![TMate PC 电池：电量指标与满电额定续航趋势](docs/screenshots/pc-battery.jpg)

### H5 · 手机端

| 概览 | 行程 |
| --- | --- |
| [<img src="docs/screenshots/h5-overview.jpg" alt="TMate H5 概览与固定底部导航" width="300" />](docs/screenshots/h5-overview.jpg) | [<img src="docs/screenshots/h5-drives.jpg" alt="TMate H5 行程记录列表" width="300" />](docs/screenshots/h5-drives.jpg) |

| 充电 | 电池 |
| --- | --- |
| [<img src="docs/screenshots/h5-charges.jpg" alt="TMate H5 充电记录与费用" width="300" />](docs/screenshots/h5-charges.jpg) | [<img src="docs/screenshots/h5-battery.jpg" alt="TMate H5 电池指标与续航趋势" width="300" />](docs/screenshots/h5-battery.jpg) |

## 三种连接方式

| 场景 | 使用方式 | 说明 |
| --- | --- | --- |
| **已有 TeslaMate + Grafana（推荐）** | App 设置 → **Grafana 直连** | 填入 Grafana 地址（支持 `/grafana` 反代子路径）与账号密码 / Service Account Token，无需自建 TMate 后端 |
| **没有自建环境** | App 设置 → **TMate 云服务** | 登录兼容 [SaaS 协议](docs/saas-protocol.md) 的多租户云服务（可在 `mobile.config.json` 配置 `saasApiUrl`） |
| **已有自建 TMate 后端** | App / 网页设置 → **自建后端** | 继续兼容原有 PostgreSQL + MQTT 自托管服务与局域网 30 天配对 Cookie |

### 文档导航

- [Android / iOS 打包与 App 配置](docs/mobile.md)
- [多租户云服务（SaaS）开放对接协议](docs/saas-protocol.md)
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

- `saasApiUrl`（可选）：闭源发版构建时可填入官方 HTTPS 云服务地址；开源仓库默认留空，**严禁写入任何密钥**。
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

`build:web` 输出 `www/`，用于 Capacitor 同步到 Android / iOS 工程（`npm run mobile:sync`）。

```text
app/、mobile/         客户端网页与 App 入口
components/           共享界面、多模式连接设置、开源/高德行程地图
lib/                  Grafana 直连引擎、多租户 SaaS 客户端、开源底图/高德引擎、原生 HTTP 传输
server/               可选保留的旧版自托管只读 PostgreSQL / MQTT 后端
deploy/、scripts/     配置校验、移动打包、一键安装与部署模板
docs/                 SaaS 协议、移动端打包、数据口径与部署文档
android/、ios/        Capacitor 原生工程
```

## 安全与边界

- **只读与透明**：Grafana 直连模式仅在本地构造参数化 `SELECT` / `WITH` 语句，拒绝分号多语句与 `tokens` 表访问。
- **本机密钥隔离**：用户选填的高德 Web Key 与「记住连接」配置仅存储在当前设备本地，不上传第三方服务器；点击断开或清除立即删除。
- **HTTPS 优先**：公网连接强制 HTTPS，原生传输默认禁用跨站重定向以防凭据泄漏。

## 致谢

特别感谢 **[TeslaMate](https://github.com/teslamate-org/teslamate)** 项目与社区维护者，以及 [Capacitor](https://capacitorjs.com/)、[React](https://react.dev/)、[Recharts](https://recharts.org/)、[OpenStreetMap](https://www.openstreetmap.org/)、[CARTO](https://carto.com/) 等开源生态。

TMate 是独立第三方客户端，**不是 Tesla、TeslaMate、Grafana 或高德的官方应用**。
