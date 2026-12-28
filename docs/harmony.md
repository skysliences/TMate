# TMate 鸿蒙版

在 DevEco Studio 中打开 `harmony/`。应用采用 HarmonyOS Stage 工程，包名为 `dev.bugo.voltlog`，面向手机和平板。首个鸿蒙构建沿用 1.2.8，独立从 versionCode 1 开始，最低 API 12，目标 API 24。

ArkTS 和 ArkUI 负责生命周期、隐私确认、车辆授权、底部导航与系统返回。ArkWeb 加载随包发布的本地 React 页面，保留三种数据源、演示、概览、行程、充电、电池、统计和 16 种语言。页面不依赖网站部署。行程详情使用原生华为 Map Kit，保留高德静态地图选项。没有应用内更新或 Android 插件运行环境。

## 构建

在仓库根目录安装前端依赖，使用 Node 22。在本机已经配置了命令行工具，直接执行以下命令即可。

```sh
npm run harmony:build
```

命令会生成本地网页、隐私资源并构建 Release HAP，输出到 `outputs/`，同时生成 SHA-256 校验文件。使用 DevEco Studio 调试时，先运行 `npm run harmony:prepare`，再打开工程。共享页面或隐私内容变动后重新执行准备命令。生成的 rawfile 内容和 SDK 不纳入 Git。

其他电脑可安装华为 HarmonyOS Command Line Tools，本次测试使用 6.1.1.280 和 SDK 6.1.1。设置环境变量 `HARMONY_TOOLS` 指向包含 bin 和 sdk 的工具根目录，分开放置时可覆盖 `DEVECO_SDK_HOME` 和 `HVIGOR`。本机默认工具位置为 `work/harmony-tools/command-line-tools`。若工具放在本仓库内，请在工具的上级目录放置指定 CommonJS 的 package.json，避免继承仓库的 ES 模块设置。

## 行程地图

- 在华为开发者中心核对鸿蒙应用 `dev.bugo.voltlog`，为该应用开通地图服务后刷新调试 Profile 并重新签名。若仍仅显示轨迹和图标，检查签名证书、公钥指纹与地图服务联网状态。详见[华为地图显示异常排查](https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs/map-kit-troubleshooting-0004/)。
- 演示、Grafana 和自建服务默认使用华为地图。旧版的 OSM 和 CARTO 偏好均映射至华为地图。仅传递行程坐标给本机组件，最多均匀取 2048 点，保留两端。应用不请求手机定位权限。真机检查道路、轨迹、缩放、起终点、返回和滚动对齐。
- TMate Cloud 默认使用托管高德。其他连接可在设置选择高德，按需配置用户自己的 Web 服务 Key。高德失败时可以手动切换到华为地图。

## 签名与验证

未配置签名时会生成带 unsigned 后缀的 HAP。真机调试请在 DevEco Studio 的 Project Structure → Signing Configs 中为本应用配置鸿蒙调试签名，并连接已开启调试的设备。正式发布需使用与应用标识匹配的鸿蒙发布证书和 Profile。不要提交私钥、口令或带签名凭据的工程配置。

- 新安装时先检查隐私正文和同意、不同意按钮。不同意应退出，同意后才会创建 ArkWeb。设置中的隐私入口可查看正文或撤回同意。应用按打包正文的摘要记录同意状态。
- 在无网络环境下进入演示，检查五个导航标签、详情返回、输入法避让、语言切换和横竖屏。地图无法加载时，行程应保留本地轨迹、统计和曲线，并提供重试。
- 分别使用测试用的 Grafana、云服务和自建服务 HTTPS 地址测试。先拒绝车辆授权，确认连接停止。再同意并验证登录、记录详情、断网重试和断开。仅按用户选择将 Grafana 或云服务凭据写入鸿蒙 Asset Store。重启后恢复已保存连接仍需车辆授权。
- 运行 `npm test` 和 `npm run typecheck`。浏览器模拟桥接测试不能覆盖 ArkWeb、RCP、Asset Store 及真机签名行为。

鸿蒙专用的 16 种语言文案位于 `harmony/privacy/`。`scripts/build-harmony.mjs` 校验后按正文生成版本摘要，首次弹窗与设置使用同一个本地资源。发布前应复核运营主体、联系方式、实际服务和上架材料。
