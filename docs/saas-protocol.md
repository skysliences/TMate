# TMate 多租户云服务（SaaS）开放对接协议

TMate 采用 **「开源客户端 + 可选闭源多租户 SaaS 后端」** 的分层架构：

- **开源客户端（本仓库）**：主打 Android / iOS App（兼顾 Web），支持用户免费直连自己的 Grafana（零后端部署），也支持通过本文档定义的公开 HTTP 协议接入任意兼容的 TMate 多租户云服务。开源仓库不包含任何 SaaS 内部业务逻辑、采集器、计费代码或私有服务器地址。
- **闭源 SaaS 后端（独立私有仓库）**：为没有自建 TeslaMate / Grafana 的车主提供多租户车辆数据采集、托管存储、实时状态与订阅管理。只要对外实现本文档约定的接口，即可直接与本开源客户端协同工作。

---

## 1. 客户端构建与入口配置

闭源发版构建官方 App 时，可在 [mobile.config.json](../mobile.config.json) 中填入公开的 HTTPS 接入地址（禁止填写任何密钥）：

```json
{
  "defaultServerUrl": "",
  "androidHttpOrigin": "",
  "saasApiUrl": "https://cloud.your-domain.com"
}
```

- 开源仓库默认保持 `saasApiUrl` 为空字符串，用户在设置页「TMate 云服务」中仍可手动填写任意兼容的云服务地址。
- `scripts/configure-mobile.mjs` 会强制校验 `saasApiUrl` 必须为纯 `https://` origin，且不含路径、凭据或密钥。

---

## 2. 认证接口约定

### 2.1 账号登录：`POST /api/auth/login`

- **请求头**：`Content-Type: application/json`
- **请求体**：
  ```json
  {
    "account": "user@example.com",
    "email": "user@example.com",
    "password": "user-password"
  }
  ```
- **成功响应（HTTP 200）**：
  ```json
  {
    "accessToken": "<JWT or opaque bearer token>",
    "user": {
      "email": "user@example.com",
      "name": "车主昵称",
      "plan": "Pro",
      "tenantId": "tenant_01"
    }
  }
  ```
- **错误响应**：
  - `401`：账号或密码错误（支持返回 `{ "error": "自定义中文提示" }`）
  - `403`：订阅到期或账号被禁用

### 2.2 退出登录：`POST /api/auth/logout`（可选）

- **请求头**：`Authorization: Bearer <accessToken>`
- **作用**：撤销当前设备令牌；即便离线或服务端未实现该接口，客户端也会清理本地会话。

### 2.3 健康与能力声明：`GET /api/health`（推荐）

```json
{
  "service": "tmate-saas",
  "appName": "TMate",
  "version": "1.0.0",
  "capabilities": {
    "multiTenant": true,
    "auth": true,
    "live": true,
    "maps": true
  }
}
```

---

## 3. 多租户只读车辆数据接口

所有车辆数据接口均通过 `Authorization: Bearer <accessToken>` 鉴权。**闭源后端必须从令牌中解析租户 / 用户身份，并严格校验 `carId`、`driveId`、`chargeId` 的归属，严禁跨租户越权访问。**

数据字段与口径与 [数据口径与接口](./data-and-api.md) 完全一致：

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/cars` | 返回当前租户名下的车辆列表 `{ cars: CarInfo[] }` |
| `GET /api/cars/:id/dashboard?days=7\|30\|90` | 返回车辆概览、`status`、`recent30`、`totals`、`daily`、`battery` 及前 50 条行程/充电 |
| `GET /api/cars/:id/drives?days=30&offset=0&limit=30` | 行程分页 `{ items, hasMore, nextOffset }` |
| `GET /api/cars/:id/charges?days=30&offset=0&limit=30` | 充电分页 `{ items, hasMore, nextOffset }` |
| `GET /api/cars/:id/drives/:driveId/track` | 行程轨迹与车速采样 `{ points: TrackPoint[] }` |
| `GET /api/cars/:id/drives/:driveId/detail` | 行程净耗电、动能回收与电池曲线 `{ energy, battery }` |
| `GET /api/cars/:id/charges/:chargeId/curve` | 充电功率与电量曲线 `{ points }` |
| `GET /api/cars/:id/drives/:driveId/map?focus=route\|start\|end&zoom=-2..4` | **可选**：若后端托管高德地图可提供该接口；返回 `503` 或未实现时，客户端会自动无缝回退到本地开源底图 |

---

## 4. 安全与合规建议（供闭源 SaaS 实现参考）

1. **只读客户端原则**：数据接口仅返回遥测与历史统计，不向客户端下发 Tesla OAuth Token / Refresh Token。
2. **多租户采集隔离**：建议结合 Tesla Fleet API / Fleet Telemetry 按租户隔离凭证与车辆采集任务，使用强加密存储第三方凭证并实施速率限制。
3. **地图与隐私边界**：客户端默认使用零配置开源底图（WGS-84）；若 SaaS 侧提供高德底图或中文逆地理编码，请做好按租户限流与坐标缓存权限控制。
